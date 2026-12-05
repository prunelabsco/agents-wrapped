import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import styles from '../app/App.module.css';
import type { SlideProps } from '../slides/registry';
import { downloadBlob, exportFilename } from './filename';
import {
  exportData,
  previewFrames,
  type ExportRequest,
  type Preset,
} from './frames';

const presets = ['story', 'slide', 'gif', 'card'] as const;
const presetKeys = {
  story: 'exportStory',
  slide: 'exportSlide',
  gif: 'exportGif',
  card: 'exportCard',
} as const;

export function ViewerSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  compactLabel,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  compactLabel?: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const selected = options.find((option) => option.value === value);

  function close() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <details
      ref={menu}
      className={styles.viewerSelect}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menu.current?.open) return;
        event.preventDefault();
        event.stopPropagation();
        close();
        trigger.current?.focus();
      }}
    >
      <summary
        ref={trigger}
        className={styles.viewerButton}
        role="button"
        aria-label={`${label}: ${selected?.label ?? ''}`}
        aria-disabled={disabled}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
      >
        {compactLabel ?? selected?.label}
      </summary>
      <div className={styles.selectOptions} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.viewerButton}
            aria-pressed={option.value === value}
            disabled={disabled}
            onClick={() => {
              trigger.current?.focus();
              close();
              onChange(option.value);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </details>
  );
}

export function ExportSheet({
  slide,
  current,
  hasSound,
  onHideProjectsToggle,
  onClose,
}: {
  slide: string;
  current: SlideProps;
  hasSound: boolean;
  onHideProjectsToggle: () => void;
  onClose: () => void;
}) {
  const { t } = current;
  const dialog = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController>(null);
  const [preset, setPreset] = useState<Preset>(
    slide === 'trading-cards' || slide === 'summary' ? 'card' : 'story',
  );
  const { hideProjects } = current.data;
  const helpId = useId();
  const [helpOpen, setHelpOpen] = useState(false);
  const [sound, setSound] = useState(hasSound);
  const [previews, setPreviews] = useState<string[]>([]);
  const [previewError, setPreviewError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [realtime, setRealtime] = useState(false);
  const [notice, setNotice] = useState<
    'exportError' | 'exportCancelled' | 'exportSaved' | null
  >(null);
  const isVideo = preset === 'story' || preset === 'slide';

  function request(): ExportRequest {
    return {
      preset,
      data: exportData(current.data, hideProjects, current.locale),
      locale: current.locale,
      activeSlide: slide,
      selectedChoice: current.selectedChoice,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      sound: isVideo && sound,
    };
  }

  const readRequest = useEffectEvent(request);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      job.current?.abort();
      element?.close();
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    let urls: string[] = [];
    setPreviews([]);
    setPreviewError(false);
    void document.fonts.ready
      .then(() => {
        if (ignore) return undefined;
        return previewFrames(document.createElement('canvas'), readRequest());
      })
      .then(
        (blobs) => {
          if (ignore || !blobs) return;
          urls = blobs.map((blob) => URL.createObjectURL(blob));
          setPreviews(urls);
        },
        () => {
          if (!ignore) setPreviewError(true);
        },
      );
    return () => {
      ignore = true;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [preset, hideProjects, current.locale, current.selectedChoice, slide]);

  async function start() {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    const settings = request();
    const started = performance.now();
    setProgress(0);
    setRemaining(null);
    setRealtime(false);
    setNotice(null);
    setBusy(true);
    try {
      const { renderExport } = await import('./render-export');
      const blob = await renderExport(settings, {
        signal: controller.signal,
        mode: setRealtime,
        progress: (fraction) => {
          if (controller.signal.aborted) return;
          setProgress(fraction);
          if (fraction > 0.03)
            setRemaining(
              Math.ceil(
                ((performance.now() - started) * (1 / fraction - 1)) / 1000,
              ),
            );
        },
      });
      controller.signal.throwIfAborted();
      downloadBlob(blob, exportFilename(settings, blob.type));
      setNotice('exportSaved');
    } catch {
      setNotice(controller.signal.aborted ? 'exportCancelled' : 'exportError');
    } finally {
      job.current = null;
      setBusy(false);
    }
  }

  function close() {
    job.current?.abort();
    onClose();
  }

  const percent = new Intl.NumberFormat(current.locale, {
    style: 'percent',
  }).format(progress);
  const etaUnit = remaining !== null && remaining >= 60 ? 'minute' : 'second';
  const eta =
    remaining === null
      ? ''
      : t('exportEta').replace(
          '{time}',
          new Intl.NumberFormat(current.locale, {
            style: 'unit',
            unit: etaUnit,
            unitDisplay: 'long',
          }).format(
            etaUnit === 'minute' ? Math.ceil(remaining / 60) : remaining,
          ),
        );
  return (
    <dialog
      ref={dialog}
      className={styles.exportSheet}
      aria-label={t('exportTitle')}
      onCancel={close}
    >
      <div className={styles.exportHeader}>
        <h2>{t('exportTitle')}</h2>
        <button type="button" className={styles.viewerButton} onClick={close}>
          {t('exportClose')}
        </button>
      </div>
      <div className={styles.exportField}>
        <span>{t('exportPreset')}</span>
        <ViewerSelect
          label={t('exportPreset')}
          value={preset}
          disabled={busy}
          options={presets.map((value) => ({
            value,
            label: t(presetKeys[value]),
          }))}
          onChange={(value) => {
            const next = presets.find((entry) => entry === value);
            if (next) setPreset(next);
          }}
        />
      </div>
      <div className={styles.exportToggles}>
        <div className={styles.aliasCheck}>
          <label className={styles.exportCheck}>
            <input
              type="checkbox"
              checked={hideProjects}
              disabled={busy}
              onChange={onHideProjectsToggle}
            />
            {t('hideProjects')}
          </label>
          <div className={styles.help} data-open={helpOpen}>
            <button
              type="button"
              className={styles.viewerButton}
              aria-label={t('projectAliasHelpLabel')}
              aria-describedby={helpId}
              aria-expanded={helpOpen}
              onClick={() => setHelpOpen(!helpOpen)}
              onKeyDown={(event) => {
                if (event.key !== 'Escape' || !helpOpen) return;
                event.preventDefault();
                event.stopPropagation();
                setHelpOpen(false);
              }}
            >
              ?
            </button>
            <span id={helpId} role="tooltip">
              {t('projectAliasHelp')}
            </span>
          </div>
        </div>
        <label className={styles.exportCheck}>
          <input
            type="checkbox"
            checked={isVideo && sound}
            disabled={busy || !isVideo}
            onChange={() => setSound(!sound)}
          />
          {t('exportSound')}
        </label>
      </div>
      <div className={styles.exportPreviews} aria-label={t('exportPreview')}>
        {previews.length ? (
          <>
            <img src={previews[0]} alt={t('exportFirst')} />
            <img src={previews[1]} alt={t('exportLast')} />
          </>
        ) : (
          <p>{t(previewError ? 'exportPreviewError' : 'exportPreparing')}</p>
        )}
      </div>
      {busy ? (
        <div
          className={styles.exportProgress}
          role="group"
          aria-label={t('exportProgress')}
        >
          <progress max={1} value={progress} aria-label={t('exportProgress')} />
          <p aria-live="polite">{[percent, eta].filter(Boolean).join(' · ')}</p>
          {realtime ? <p>{t('exportRealtime')}</p> : null}
        </div>
      ) : notice ? (
        <p role="status">{t(notice)}</p>
      ) : null}
      <div className={styles.exportActions}>
        {busy ? (
          <button
            type="button"
            className={styles.viewerButton}
            onClick={() => job.current?.abort()}
          >
            {t('exportCancel')}
          </button>
        ) : (
          <button
            type="button"
            className={styles.exportPrimary}
            onClick={() => void start()}
          >
            {t('exportDownload')}
          </button>
        )}
      </div>
    </dialog>
  );
}
