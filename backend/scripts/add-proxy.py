p = 'backend/src/modules/evidence/index.ts'
s = open(p).read()

proxy = r'''
  // Upload proxy (avoids CORS issues with object storage)
  app.post('/uploads/proxy', async (request, reply) => {
    const input = z.object({
      organizationId: z.uuid(),
      caseId: z.uuid().optional(),
      incidentId: z.uuid().optional(),
      fileName: z.string().trim().min(1).max(255),
      mediaType: z.string().trim().min(3).max(200),
      byteSize: z.number().int().positive().max(100 * 1024 * 1024),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      classification: z.enum(['public', 'internal', 'confidential', 'restricted']).default('confidential'),
      evidenceType: z.enum(['attachment', 'image', 'video', 'audio', 'document', 'log', 'statement']).default('attachment'),
      fileData: z.string(),
    }).parse(request.body)
    if (!input.incidentId && !input.caseId) throw new ApiError(400, 'missing_parent', 'Either incidentId or caseId is required')
    await requireOrganizationPermission(app, request, input.organizationId, 'incidents:operate')
    const fileId = randomUUID()
    const parentId = input.incidentId ?? input.caseId ?? input.organizationId
    const storageKey = `${input.organizationId}/${parentId}/${fileId}`
    const fileBuffer = Buffer.from(input.fileData, 'base64')
    if (fileBuffer.length !== input.byteSize) throw new ApiError(422, 'size_mismatch', 'File size does not match')
    const actualSha256 = (await import('node:crypto')).createHash('sha256').update(fileBuffer).digest('hex')
    if (actualSha256 !== input.sha256) throw new ApiError(422, 'sha256_mismatch', 'File SHA-256 does not match')
    await withTenantContext(input.organizationId, async (client) => {
      if (input.incidentId) {
        const incident = await queryOne(client, 'SELECT id FROM intelligence.incidents WHERE id = $1 AND owner_organization_id = $2', [input.incidentId, input.organizationId])
        if (!incident) throw new ApiError(404, 'incident_not_found', 'Incident was not found')
      }
      if (input.caseId) {
        const caseRecord = await queryOne(client, 'SELECT id FROM intelligence.cases WHERE id = $1 AND owner_organization_id = $2', [input.caseId, input.organizationId])
        if (!caseRecord) throw new ApiError(404, 'case_not_found', 'Case was not found')
      }
      await client.query('INSERT INTO core.files (id, organization_id, uploaded_by, storage_key, original_name, media_type, byte_size, sha256, classification, malware_scan_status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [fileId, input.organizationId, request.currentUser!.id, storageKey, input.fileName, input.mediaType, input.byteSize, input.sha256, input.classification, 'pending'])
      if (input.incidentId) {
        await client.query('INSERT INTO intelligence.incident_evidence (incident_id, file_id, evidence_type, added_by) VALUES ($1, $2, $3, $4)', [input.incidentId, fileId, input.evidenceType, request.currentUser!.id])
      }
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'evidence.upload_requested', entitySchema: 'core', entityTable: 'files', entityId: fileId, requestId: request.id, metadata: { incidentId: input.incidentId, caseId: input.caseId } })
    })
    const { PutObjectCommand } = await import('@aws-sdk/client-s3')
    const { evidenceStorage } = await import('../../storage.js')
    const { config } = await import('../../config.js')
    await evidenceStorage.send(new PutObjectCommand({ Bucket: config.S3_EVIDENCE_BUCKET, Key: storageKey, ContentType: input.mediaType, Metadata: { sha256: input.sha256 }, Body: fileBuffer }))
    const { scanEvidenceObject } = await import('../../malware.js')
    let scan
    try {
      scan = await scanEvidenceObject(storageKey)
    } catch (error) {
      await withTenantContext(input.organizationId, async (client) => {
        await client.query('UPDATE core.files SET malware_scan_status = $1 WHERE id = $2', ['failed', fileId])
      })
      throw new ApiError(503, 'malware_scanner_unavailable', 'Evidence remains quarantined because malware scanning failed')
    }
    await withTenantContext(input.organizationId, async (client) => {
      await client.query('UPDATE core.files SET malware_scan_status = $1 WHERE id = $2', [scan.status, fileId])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: scan.status === 'clean' ? 'evidence.scan_clean' : 'evidence.scan_blocked', entitySchema: 'core', entityTable: 'files', entityId: fileId, requestId: request.id, metadata: { signature: scan.signature } })
      if (input.caseId) {
        await client.query('INSERT INTO intelligence.case_evidence (case_id, file_id, evidence_type, classification, added_by) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (case_id, file_id) DO NOTHING', [input.caseId, fileId, input.evidenceType, input.classification, request.currentUser!.id])
        await client.query('INSERT INTO intelligence.case_events (case_id, event_type, description, actor_user_id, metadata) VALUES ($1, $2, $3, $4, $5::jsonb)', [input.caseId, 'evidence_added', 'Evidence file uploaded and linked', request.currentUser!.id, JSON.stringify({ fileId })])
      }
    })
    if (scan.status === 'blocked') throw new ApiError(422, 'malware_detected', 'Evidence was blocked after malware detection')
    return reply.status(201).send({ fileId, scanStatus: 'clean', message: 'Upload integrity and malware checks passed' })
  })

'''

anchor = "  app.get('/:id/download'"
s = s.replace(anchor, proxy + anchor, 1)
open(p, 'w').write(s)
print('done')

