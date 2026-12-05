import { stagger } from '../../fx/stagger';
import { formatSlideStatus } from '../../player/StatusLine';
import { stageHeight, stageWidth } from '../../stage/renderer';
import { drawStat } from '../../stage/scene/number';
import { wrapText } from '../../stage/scene/text';
import type { SlideDef, SlideProps, ViewData } from '../registry';

const x = 100;
const y = 772;
const width = 880;
const height = 156;
const gap = 28;

function quizHours({ stats }: ViewData) {
  const hours = stats?.hourHistogram
    .map((count, hour) => ({ count, hour }))
    .sort((a, b) => b.count - a.count || a.hour - b.hour);
  const peak = hours?.[0];
  if (!hours || !peak || !peak.count || peak.count === hours?.[1]?.count)
    return;
  const options = hours.slice(0, 3).map(({ hour }) => hour);
  const rotate = (peak.hour + (options[1] ?? 0)) % 3;
  return {
    peak: peak.hour,
    options: [...options.slice(rotate), ...options.slice(0, rotate)],
  };
}

const hourFormat = {
  en: new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }),
  id: new Intl.DateTimeFormat('id', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }),
};

function hourLabel(hour: number, locale: SlideProps['locale']) {
  return hourFormat[locale].format(hour * 3_600_000);
}

function result(props: SlideProps, peak: number) {
  if (props.showQuizResult || props.quizTimedOut)
    return props
      .t('quizResult')
      .replace('{hour}', hourLabel(peak, props.locale));
  if (props.selectedChoice == null) return '';
  const key = props.selectedChoice === peak ? 'quizCorrect' : 'quizIncorrect';
  return props.t(key).replace('{hour}', hourLabel(peak, props.locale));
}

export const quizSlide: SlideDef = {
  id: 'quiz',
  duration: 7000,
  shaderMode: 1,
  paletteVariant: 1,
  energy: 1,
  interactive: true,
  when: (data) => Boolean(quizHours(data)),
  a11y: (props) => {
    const quiz = quizHours(props.data);
    return (quiz && result(props, quiz.peak)) || props.t('quizQuestion');
  },
  status: (props) => formatSlideStatus(props, props.t('quizStatus')),
  draw: (scene, time, props) => {
    const { context, palette, reducedMotion } = scene;
    const quiz = quizHours(props.data);
    if (!quiz) return;
    if (props.showQuizResult) {
      const entrance = stagger(0, time, { duration: 520, reducedMotion });
      context.save();
      context.globalAlpha *= entrance;
      context.translate(0, (1 - entrance) * 32);
      drawStat(
        scene,
        hourLabel(quiz.peak, props.locale),
        props.t('quizResultTitle'),
      );
      context.restore();
      return;
    }
    const entrance = reducedMotion ? 1 : 1 - (1 - Math.min(1, time / 420)) ** 3;
    context.save();
    context.globalAlpha *= entrance;
    context.translate(0, (1 - entrance) * 24);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '850 87px "Archivo Variable"';
    context.fillStyle = palette.colors[4];
    wrapText(context, props.t('quizQuestion'), width).forEach((line, index) => {
      context.fillText(line, stageWidth / 2, 552 + index * 100, width);
    });
    context.font = '600 68px "JetBrains Mono Variable"';
    quiz.options.forEach((hour, index) => {
      const top = y + index * (height + gap);
      const revealed = props.selectedChoice != null || props.quizTimedOut;
      const correct = revealed && quiz.peak === hour;
      const selected = props.selectedChoice === hour;
      context.fillStyle = correct ? palette.text : palette.colors[0];
      context.fillRect(x, top, width, height);
      context.strokeStyle =
        selected || correct ? palette.text : palette.colors[3];
      context.lineWidth = selected ? 8 : 3;
      context.strokeRect(x, top, width, height);
      context.fillStyle = correct ? palette.colors[0] : palette.colors[4];
      context.fillText(
        hourLabel(hour, props.locale),
        stageWidth / 2,
        top + height / 2,
        width - 60,
      );
    });
    context.restore();
    const feedback = result(props, quiz.peak);
    if (!feedback) return;
    const reveal = reducedMotion
      ? 1
      : Math.min(1, Math.max(0, (props.revealTime ?? time) / 320));
    const eased = 1 - (1 - reveal) ** 3;
    context.save();
    context.globalAlpha *= eased;
    context.translate(0, (1 - eased) * 22);
    context.font = '700 55px "Archivo Variable"';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = palette.colors[4];
    wrapText(context, feedback, width).forEach((line, index) => {
      context.fillText(line, stageWidth / 2, 1410 + index * 66, width);
    });
    context.restore();
  },
  Overlay: (props) => {
    const quiz = quizHours(props.data);
    if (!quiz) return null;
    return (
      <div
        className="quiz-choices"
        role="group"
        aria-label={props.t('quizQuestion')}
        style={{
          '--quiz-left': `${(x / stageWidth) * 100}%`,
          '--quiz-top': `${(y / stageHeight) * 100}%`,
          '--quiz-width': `${(width / stageWidth) * 100}%`,
          '--quiz-height': `${((height * 3 + gap * 2) / stageHeight) * 100}%`,
          '--quiz-gap': `${(gap / (height * 3 + gap * 2)) * 100}%`,
        }}
      >
        {quiz.options.map((hour) => (
          <button
            key={hour}
            type="button"
            data-slide-choice
            aria-label={hourLabel(hour, props.locale)}
            aria-disabled={props.selectedChoice != null || props.quizTimedOut}
            onClick={() => props.onSelectChoice(hour)}
          />
        ))}
      </div>
    );
  },
};
