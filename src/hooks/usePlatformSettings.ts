import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { PLATFORM_KEYS, type PlatformKey } from '@/lib/rewards';

export type PlatformAvailability = Record<PlatformKey, boolean>;

const allEnabled = (): PlatformAvailability =>
  PLATFORM_KEYS.reduce((acc, key) => ({ ...acc, [key]: true }), {} as PlatformAvailability);

/**
 * Which reward platforms are currently switched on by an administrator.
 * Defaults to "available" while loading or when the backend cannot be reached, so the public
 * page never looks broken. The database also refuses posts on a switched-off platform.
 */
export const usePlatformSettings = () => {
  const [availability, setAvailability] = useState<PlatformAvailability>(allEnabled);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('platform_settings').select('platform, enabled');
      if (error) throw error;
      const next = allEnabled();
      (data || []).forEach((row) => {
        if (row.platform in next) next[row.platform as PlatformKey] = row.enabled;
      });
      setAvailability(next);
    } catch {
      setAvailability(allEnabled());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { availability, loading, refresh };
};
