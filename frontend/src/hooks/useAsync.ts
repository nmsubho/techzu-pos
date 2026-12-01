import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { describeError } from '../api/client';

interface Settled<T> {
    key: string | null;
    data: T | null;
    error: string | null;
}

export const useAsync = <T>(load: () => Promise<T>, deps: unknown[]) => {
    const depsKey = JSON.stringify(deps);
    const [settled, setSettled] = useState<Settled<T>>({ key: null, data: null, error: null });
    const [reloading, setReloading] = useState(false);
    const requestId = useRef(0);
    const loadRef = useRef(load);

    useLayoutEffect(() => {
        loadRef.current = load;
    });

    const fetchFor = useCallback(async (key: string) => {
        const id = ++requestId.current;
        try {
            const data = await loadRef.current();
            if (id === requestId.current) setSettled({ key, data, error: null });
        } catch (err) {
            if (id === requestId.current) {
                setSettled((prev) => ({ key, data: prev.data, error: describeError(err) }));
            }
        } finally {
            if (id === requestId.current) setReloading(false);
        }
    }, []);

    useEffect(() => {
        void fetchFor(depsKey);
    }, [fetchFor, depsKey]);

    const reload = useCallback(async () => {
        setReloading(true);
        await fetchFor(depsKey);
    }, [fetchFor, depsKey]);

    return {
        data: settled.data,
        error: settled.error,
        loading: reloading || settled.key !== depsKey,
        reload,
    };
};
