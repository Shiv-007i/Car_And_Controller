// The garage. All cars drive the same; pick the one you like looking at. Their bodies are made in 3d/models/cars.py.
import { fetchModels, lod } from '../models.js';
import { CARS } from './list.js';

export { CARS };
export const fetchCars = (ids = Object.keys(CARS)) => fetchModels([...ids, 'wheel'].flatMap((id) => [...new Set([lod(`cars/${id}`, true), lod(`cars/${id}`), ...(id === 'wheel' ? ['cars/wheel.far'] : [])])]));
