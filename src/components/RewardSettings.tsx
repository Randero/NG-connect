import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { successToast, errorToast } from '@/components/ui/enhanced-toast';
import { usePlatformSettings } from '@/hooks/usePlatformSettings';
import { PLATFORM_KEYS, PLATFORMS, airtimeLabel, dataLabel, type PlatformKey } from '@/lib/rewards';

/** Admin control: switch each reward platform on or off for the public site and supporter dashboard. */
export const RewardSettings = () => {
  const { availability, refresh } = usePlatformSettings();
  const [saving, setSaving] = useState<PlatformKey | null>(null);

  const toggle = async (platform: PlatformKey, enabled: boolean) => {
    setSaving(platform);
    const { error } = await supabase
      .from('platform_settings')
      .upsert({ platform, enabled, updated_at: new Date().toISOString() }, { onConflict: 'platform' });
    setSaving(null);
    if (error) {
      errorToast('Could not save', 'You may not have permission, or the backend is not set up yet.');
      return;
    }
    await refresh();
    successToast(
      enabled ? 'Reward switched on' : 'Reward switched off',
      `${PLATFORMS[platform].label} is now ${enabled ? 'available' : 'not available'} to supporters.`
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reward availability</CardTitle>
        <CardDescription>
          Switch a platform off to show it as “Currently not available” on the public page and supporter dashboard.
          Supporters cannot select it, and the database also refuses new posts for it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {PLATFORM_KEYS.map((key) => (
          <div key={key} className="flex items-center justify-between rounded-xl border p-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{PLATFORMS[key].label}</h3>
                <Badge variant={availability[key] ? 'default' : 'secondary'}>
                  {availability[key] ? 'Available' : 'Not available'}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {airtimeLabel(key)} airtime or {dataLabel(key)} data per approved post
              </p>
            </div>
            <Switch
              checked={availability[key]}
              disabled={saving === key}
              onCheckedChange={(checked) => toggle(key, checked)}
              aria-label={`${PLATFORMS[key].label} available`}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default RewardSettings;
