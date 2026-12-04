import { createContext } from 'react';
import {
  wrappedDataSchema,
  type WrappedData,
} from '../../../src/shared/schema';

export interface ViewerData {
  recap: WrappedData | null;
  hideProjects: boolean;
}

export const DataContext = createContext<ViewerData>({
  recap: null,
  hideProjects: false,
});

export async function loadViewerData(url: URL): Promise<ViewerData> {
  const hideProjects = url.searchParams.get('hideProjects') === '1';
  const token = url.searchParams.get('t');
  if (!token) return { recap: null, hideProjects };

  const query = new URLSearchParams({ t: token });
  const response = await fetch(`/api/data?${query}`);
  if (!response.ok) throw new Error('Could not load recap.');
  return {
    recap: wrappedDataSchema.parse(await response.json()),
    hideProjects,
  };
}
