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
  const devDemo = import.meta.env.DEV && url.searchParams.has('demo');
  if (!token && !devDemo) return { recap: null, hideProjects };

  const recapUrl = token
    ? `/api/data?${new URLSearchParams({ t: token })}`
    : url.searchParams.get('demo') === 'multi'
      ? '/api/demo?agents=all'
      : '/api/demo';
  const response = await fetch(recapUrl);
  if (!response.ok) throw new Error('Could not load recap.');
  return {
    recap: wrappedDataSchema.parse(await response.json()),
    hideProjects,
  };
}
