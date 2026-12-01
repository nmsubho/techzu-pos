import { createContext, useContext } from 'react';
import type { Outlet } from '../api/types';

export interface OutletsContextValue {
    outlets: Outlet[];
    loading: boolean;
    error: string | null;
    reload: () => Promise<void>;
}

export const OutletsContext = createContext<OutletsContextValue | null>(null);

export const useOutlets = () => {
    const value = useContext(OutletsContext);
    if (!value) throw new Error('useOutlets must be used inside OutletsProvider');
    return value;
};
