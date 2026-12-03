import { ApiFormField } from '../types/models';

// Mock de la API del tutor. Reemplazar por fetch real cuando la API esté disponible.
export async function fetchFormSchemaMock(): Promise<ApiFormField[]> {
  return [
    { name: 'edad', type: 'number' },
    { name: 'address', type: 'string' },
  ];
}
