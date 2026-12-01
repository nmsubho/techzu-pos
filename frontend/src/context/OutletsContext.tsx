import { createContext, useContext, type ReactNode } from 'react';
import { api } from '../api/client';
import type { Outlet } from '../api/types';
import { useAsync } from '../hooks/useAsync';

interface OutletsContextValue {
    outlets: Outlet[];
    loading: boolean;
    error: string | null;
    reload: () => Promise<void>;
}

const OutletsContext = createContext<OutletsContextValue | null>(null);

export const OutletsProvider = ({ children }: { children: ReactNode }) => {
    const { data, loading, error, reload } = useAsync(() => api.outlets.list(), []);
    return (
        <OutletsContext.Provider value={{ outlets: data ?? [], loading, error, reload }}>
            {children}
        </OutletsContext.Provider>
    );
};

export const useOutlets = () => {
    const value = useContext(OutletsContext);
    if (!value) throw new Error('useOutlets must be used inside OutletsProvider');
    return value;
};
