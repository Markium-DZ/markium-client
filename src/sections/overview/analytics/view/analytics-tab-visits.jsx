import PropTypes from 'prop-types';

import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Unstable_Grid2';
import CardHeader from '@mui/material/CardHeader';

import { fNumber } from 'src/utils/format-number';
import { fDateTime } from 'src/utils/format-time';

import { useTranslate } from 'src/locales';
import { useGetVisitStats } from 'src/api/analytics';

import Iconify from 'src/components/iconify';

import AnalyticsTableCard from '../analytics-table-card';
import AnalyticsWidgetSummary from '../analytics-widget-summary';
import AnalyticsWebsiteVisits from '../analytics-website-visits';
import AnalyticsCurrentVisits from '../analytics-current-visits';
import AnalyticsConversionRates from '../analytics-conversion-rates';

// ----------------------------------------------------------------------

// Basic statistics, every plan: read from the server's visit log, updated every hour.
export default function AnalyticsTabVisits({ dateFrom }) {
  const { t } = useTranslate();
  const {
    visitStats: s,
    visitStatsLoading: loading,
    visitStatsError: error,
    visitStatsMutate: retry,
  } = useGetVisitStats(dateFrom);

  const totals = s?.totals || {};
  const daily = s?.daily || [];
  const label = (prefix, value) => t(`${prefix}_${value}`);
  // While loading, cards show a dash rather than 0: "nobody visited" must never be shown by mistake.
  const count = (value) => (loading || !s ? undefined : value || 0);
  const show = (value) => (value === undefined ? '—' : fNumber(value) || '0');

  if (error && !s) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => retry()}>
            {t('visits_retry')}
          </Button>
        }
      >
        {t('visits_error')}
      </Alert>
    );
  }

  return (
    <Grid container spacing={3}>
      <Grid xs={6} md={3}>
        <AnalyticsWidgetSummary
          title={t('visits_total')}
          description={t('visits_total_desc')}
          formatter={show}
          total={count(totals.visits)}
          icon={<Iconify icon="solar:shop-2-bold-duotone" width={32} />}
        />
      </Grid>
      <Grid xs={6} md={3}>
        <AnalyticsWidgetSummary
          title={t('visits_visitors')}
          description={t('visits_visitors_desc')}
          formatter={show}
          total={count(totals.visitors)}
          color="info"
          icon={<Iconify icon="solar:users-group-rounded-bold-duotone" width={32} />}
        />
      </Grid>
      <Grid xs={6} md={3}>
        <AnalyticsWidgetSummary
          title={t('visits_product_views')}
          description={t('visits_product_views_desc')}
          formatter={show}
          total={count(totals.product_views)}
          color="warning"
          icon={<Iconify icon="solar:eye-bold-duotone" width={32} />}
        />
      </Grid>
      <Grid xs={6} md={3}>
        <AnalyticsWidgetSummary
          title={t('visits_orders')}
          description={t('visits_orders_desc')}
          formatter={show}
          total={count(totals.orders)}
          color="success"
          icon={<Iconify icon="solar:cart-large-4-bold-duotone" width={32} />}
        />
      </Grid>

      <Grid xs={12}>
        <Card>
          <CardHeader
            title={t('visits_daily')}
            subheader={
              s?.last_import_at
                ? `${t('visits_daily_desc')} · ${t('visits_last_update')} ${fDateTime(s.last_import_at)}`
                : t('visits_daily_desc')
            }
          />
          <AnalyticsWebsiteVisits
            loading={loading}
            chart={{
              labels: daily.map((d) => d.date),
              series: [
                { name: t('visits_total'), type: 'area', fill: 'gradient', data: daily.map((d) => d.visits) },
                { name: t('visits_visitors'), type: 'line', data: daily.map((d) => d.visitors) },
                { name: t('visits_orders'), type: 'line', data: daily.map((d) => d.orders) },
              ],
            }}
          />
        </Card>
      </Grid>

      <Grid xs={12} md={6}>
        <Card sx={{ height: 1, display: 'flex', flexDirection: 'column' }}>
          <CardHeader title={t('visits_apps')} subheader={t('visits_apps_desc')} />
          <AnalyticsConversionRates
            loading={loading}
            chart={{ series: (s?.apps || []).map((a) => ({ label: label('visits_app', a.app), value: a.visits })) }}
          />
        </Card>
      </Grid>

      <Grid xs={12} md={6}>
        <Card sx={{ height: 1, display: 'flex', flexDirection: 'column' }}>
          <CardHeader title={t('visits_ads')} subheader={t('visits_ads_desc')} />
          <AnalyticsCurrentVisits
            loading={loading}
            chart={{
              series: [
                ...(s?.ads || []).map((a) => ({ label: label('visits_ad', a.ad), value: a.visits })),
                { label: t('visits_ad_none'), value: Math.max((totals.visits || 0) - (totals.paid_visits || 0), 0) },
              ],
            }}
          />
        </Card>
      </Grid>

      <Grid xs={12} md={6}>
        <Card sx={{ height: 1, display: 'flex', flexDirection: 'column' }}>
          <CardHeader title={t('visits_campaigns')} subheader={t('visits_campaigns_desc')} />
          <AnalyticsTableCard
            columns={[
              { key: 'cmp', label: t('visits_campaign'), truncate: 200 },
              { key: 'src', label: t('visits_source'), truncate: 120 },
              { key: 'visits', label: t('visits_total'), align: 'right', format: fNumber },
            ]}
            rows={(s?.campaigns || []).map((c) => ({ cmp: c.cmp || '—', src: c.src || '—', visits: c.visits }))}
          />
        </Card>
      </Grid>

      <Grid xs={12} md={6}>
        <Card sx={{ height: 1, display: 'flex', flexDirection: 'column' }}>
          <CardHeader title={t('visits_top_products')} subheader={t('visits_top_products_desc')} />
          <AnalyticsTableCard
            columns={[
              { key: 'name', label: t('visits_product'), truncate: 220 },
              { key: 'views', label: t('visits_views'), align: 'right', format: fNumber },
              { key: 'orders', label: t('visits_orders'), align: 'right', format: fNumber },
            ]}
            rows={(s?.top_products || []).map((p) => ({ name: p.name || `#${p.product_id}`, views: p.views, orders: p.orders }))}
          />
        </Card>
      </Grid>

      <Grid xs={12} md={8}>
        <Card>
          <CardHeader title={t('visits_hours')} subheader={t('visits_hours_desc')} />
          <AnalyticsWebsiteVisits
            loading={loading}
            chart={{
              labels: (s?.hours || []).map((_, h) => `${String(h).padStart(2, '0')}:00`),
              series: [{ name: t('visits_total'), type: 'area', fill: 'gradient', data: s?.hours || [] }],
            }}
          />
        </Card>
      </Grid>

      <Grid xs={12} md={4}>
        <Card sx={{ height: 1, display: 'flex', flexDirection: 'column' }}>
          <CardHeader title={t('visits_devices')} />
          <AnalyticsCurrentVisits
            loading={loading}
            chart={{ series: (s?.devices || []).map((d) => ({ label: label('visits_device', d.device), value: d.visits })) }}
          />
        </Card>
      </Grid>
    </Grid>
  );
}

AnalyticsTabVisits.propTypes = {
  dateFrom: PropTypes.string,
};
