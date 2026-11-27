import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getServicePage } from '../content/services';
import { useLanguage } from '../i18n/LanguageContext';
import { trackPurchase } from '../utils/tracking';
import Seo from '../components/Seo';
import PageHeader from '../components/PageHeader';
import SmartLink from '../components/SmartLink';
import { ArrowRightIcon } from '../components/Icons';

// Vuelta desde Stripe tras pagar (?session_id=cs_…). Confirma el pago con /api/checkout y lo envía como venta a las
// campañas una sola vez; el id de la sesión evita duplicados aunque se recargue la página.
const PaymentComplete = () => {
  const { t, tr } = useLanguage();
  const { search } = useLocation();
  const [state, setState] = useState({ status: 'checking' }); // checking | paid | failed
  const tracked = useRef(false);

  useEffect(() => {
    const sessionId = new URLSearchParams(search).get('session_id');
    if (!sessionId) {
      setState({ status: 'failed' });
      return undefined;
    }
    let cancelled = false;
    fetch(`/api/checkout?session_id=${encodeURIComponent(sessionId)}`)
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.paid) {
          setState({ status: 'failed' });
          return;
        }
        setState({ status: 'paid', service: data.service });
        if (!tracked.current) {
          tracked.current = true;
          trackPurchase({ service: data.service, value: data.value, currency: data.currency, transactionId: sessionId, subscription: data.mode === 'subscription' });
        }
      })
      .catch(() => !cancelled && setState({ status: 'failed' }));
    return () => {
      cancelled = true;
    };
  }, [search]);

  const page = state.service ? getServicePage(state.service) : null;
  const title = { checking: t('paymentComplete.checking'), paid: t('paymentComplete.okTitle'), failed: t('paymentComplete.failTitle') }[state.status];
  const text = { paid: t('paymentComplete.okText'), failed: t('paymentComplete.failText') }[state.status];

  return (
    <>
      <Seo title={t('paymentComplete.title')} description={t('paymentComplete.okText')} path="/pago-completado" noindex />
      <PageHeader eyebrow={t('paymentComplete.title')} title={title} subtitle={text}>
        {page?.checkout && (
          <p className="text-gray-200 mb-6">
            {t('paymentComplete.hired')}: <span className="text-white font-semibold">{tr(page.checkout.product)}</span>
          </p>
        )}
        {state.status !== 'checking' && (
          <SmartLink to="/" className="btn !my-0">{t('paymentComplete.back')}<ArrowRightIcon /></SmartLink>
        )}
      </PageHeader>
    </>
  );
};

export default PaymentComplete;
