import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError } from '../api/client';

export const useAsync = <T>(load: () => Promise<T>, deps: unknown[]) => {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const requestId = useRef(0);

    const run = useCallback(async () => {
        const id = ++requestId.current;
        setLoading(true);
        try {
            const result = await load();
            if (id === requestId.current) {
                setData(result);
                setError(null);
            }
        } catch (err) {
            if (id === requestId.current) setError(describeError(err));
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, deps);

    useEffect(() => {
        void run();
    }, [run]);

    return { data, error, loading, reload: run, setData };
};
