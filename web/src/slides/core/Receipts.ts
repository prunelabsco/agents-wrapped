import { formatSlideStatus } from '../../player/StatusLine';
import { describeRows, drawRows } from '../../stage/scene/list';
import type { SlideDef, SlideProps, ViewData } from '../registry';

function tokenTotal({ stats }: ViewData) {
  const tokens = stats?.tokens;
  return tokens
    ? tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite
    : 0;
}

function receipt({ data, locale, t }: SlideProps) {
  const tokens = data.stats?.tokens;
  const format = new Intl.NumberFormat(locale);
  return {
    rows: tokens
      ? [
          { label: t('receiptInput'), value: format.format(tokens.input) },
          { label: t('receiptOutput'), value: format.format(tokens.output) },
          ...(tokens.reasoning > 0
            ? [
                {
                  label: t('receiptReasoning'),
                  value: format.format(tokens.reasoning),
                },
              ]
            : []),
          {
            label: t('receiptCacheRead'),
            value: format.format(tokens.cacheRead),
          },
          {
            label: t('receiptCacheWrite'),
            value: format.format(tokens.cacheWrite),
          },
        ]
      : [],
    total: t('receiptTotal').replace(
      '{count}',
      format.format(tokenTotal(data)),
    ),
  };
}

export const receiptsSlide: SlideDef = {
  id: 'receipts',
  duration: 5200,
  shaderMode: 1,
  paletteVariant: 2,
  energy: 1,
  when: (data) => tokenTotal(data) > 0,
  status: (props) => formatSlideStatus(props, props.t('receiptTitle')),
  a11y: (props) => {
    const { rows, total } = receipt(props);
    return `${describeRows(props.t('receiptTitle'), rows)}. ${total}`;
  },
  draw: (scene, time, props) => {
    const { rows, total } = receipt(props);
    drawRows(scene, time, props.t('receiptTitle'), rows, total);
  },
};
