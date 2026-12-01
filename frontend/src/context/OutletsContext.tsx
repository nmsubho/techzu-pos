import type { ReactNode } from 'react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { OutletsContext } from './outlets';

export const OutletsProvider = ({ children }: { children: ReactNode }) => {
    const { data, loading, error, reload } = useAsync(() => api.outlets.list(), []);
    return (
        <OutletsContext.Provider value={{ outlets: data ?? [], loading, error, reload }}>
            {children}
        </OutletsContext.Provider>
    );
};
