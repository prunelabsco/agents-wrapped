import { formatSlideStatus } from '../../player/StatusLine';
import { describeRows, drawRows } from '../../stage/scene/list';
import type { SlideDef, SlideProps } from '../registry';

function chatRows({ data, locale, t }: SlideProps) {
  const chat = data.recap?.claudeChat;
  if (!chat) return [];
  const format = new Intl.NumberFormat(locale);
  return [
    { label: t('chatConversations'), value: format.format(chat.conversations) },
    { label: t('chatMessages'), value: format.format(chat.messages) },
  ];
}

export const chatSlide: SlideDef = {
  id: 'chat',
  duration: 4900,
  shaderMode: 1,
  paletteVariant: 2,
  energy: 1,
  when: ({ recap }) =>
    Boolean(recap?.claudeChat?.conversations || recap?.claudeChat?.messages),
  a11y: (props) => describeRows(props.t('chatStatus'), chatRows(props)),
  status: (props) => formatSlideStatus(props, props.t('chatStatus')),
  draw: (scene, time, props) => {
    drawRows(scene, time, props.t('chatStatus'), chatRows(props));
  },
};
