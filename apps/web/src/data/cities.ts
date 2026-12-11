import { City } from '@/types/map';

export const CITIES: City[] = [
  {
    id: 'nairobi',
    name: 'Nairobi',
    country: 'Kenya',
    coordinates: [36.8219, -1.2921],
    population: 4397073,
    metadata: { capital: true, region: 'East Africa' }
  },
  {
    id: 'mombasa',
    name: 'Mombasa',
    country: 'Kenya',
    coordinates: [39.6682, -4.0435],
    population: 1208333,
    metadata: { port: true, region: 'Coastal' }
  },
  {
    id: 'kampala',
    name: 'Kampala',
    country: 'Uganda',
    coordinates: [32.5825, 0.3476],
    population: 1680800,
    metadata: { capital: true, region: 'Central' }
  },
  {
    id: 'dar_es_salaam',
    name: 'Dar es Salaam',
    country: 'Tanzania',
    coordinates: [39.2083, -6.7924],
    population: 6701650,
    metadata: { port: true, region: 'Coastal' }
  },
  {
    id: 'dodoma',
    name: 'Dodoma',
    country: 'Tanzania',
    coordinates: [35.7517, -6.1731],
    population: 410956,
    metadata: { capital: true, region: 'Central' }
  },
  {
    id: 'eldoret',
    name: 'Eldoret',
    country: 'Kenya',
    coordinates: [35.2698, 0.5143],
    population: 475716,
    metadata: { region: 'Rift Valley' }
  },
  {
    id: 'nakuru',
    name: 'Nakuru',
    country: 'Kenya',
    coordinates: [36.0800, -0.3031],
    population: 570674,
    metadata: { region: 'Rift Valley' }
  },
  {
    id: 'kisumu',
    name: 'Kisumu',
    country: 'Kenya',
    coordinates: [34.7680, -0.0917],
    population: 610082,
    metadata: { region: 'Nyanza' }
  },
  {
    id: 'arusha',
    name: 'Arusha',
    country: 'Tanzania',
    coordinates: [36.6830, -3.3869],
    population: 416442,
    metadata: { region: 'Northern' }
  },
  {
    id: 'kigali',
    name: 'Kigali',
    country: 'Rwanda',
    coordinates: [30.0619, -1.9441],
    population: 1132686,
    metadata: { capital: true, region: 'Central' }
  }
];