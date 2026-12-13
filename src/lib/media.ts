import { useEffect, useState } from 'react';
import { mediaGet } from './db';
import type { Assets } from './engine';
import type { Scene } from './types';

let actx: AudioContext | null = null;
export function audioCtx() {
  if (!actx) actx = new AudioContext();
  return actx;
}

const imgCache = new Map<string, Promise<HTMLImageElement | null>>();
const audCache = new Map<string, Promise<AudioBuffer | null>>();
const urlCache = new Map<string, Promise<string | null>>();

export function mediaUrl(id: string): Promise<string | null> {
  if (!urlCache.has(id)) {
    urlCache.set(id, mediaGet(id).then((b) => (b ? URL.createObjectURL(b) : null)));
  }
  return urlCache.get(id)!;
}

function loadImage(id: string) {
  if (!imgCache.has(id)) {
    imgCache.set(
      id,
      mediaUrl(id).then(async (url) => {
        if (!url) return null;
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => null);
        return img;
      }),
    );
  }
  return imgCache.get(id)!;
}

function loadAudio(id: string) {
  if (!audCache.has(id)) {
    audCache.set(
      id,
      mediaGet(id).then(async (b) => (b ? audioCtx().decodeAudioData(await b.arrayBuffer()).catch(() => null) : null)),
    );
  }
  return audCache.get(id)!;
}

export function useSceneAssets(scenes: Scene[]) {
  const [assets, setAssets] = useState<Assets>({ images: new Map(), audio: new Map() });
  const key = scenes.map((s) => `${s.imageId || ''}:${s.audioId || ''}`).join('|');
  useEffect(() => {
    let alive = true;
    (async () => {
      const images = new Map<string, HTMLImageElement>();
      const audio = new Map<string, AudioBuffer>();
      await Promise.all(
        scenes.flatMap((s) => [
          s.imageId ? loadImage(s.imageId).then((i) => i && images.set(s.imageId!, i)) : null,
          s.audioId ? loadAudio(s.audioId).then((a) => a && audio.set(s.audioId!, a)) : null,
        ]),
      );
      if (alive) setAssets({ images, audio });
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return assets;
}

export function useMediaUrl(id?: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return setUrl(null);
    mediaUrl(id).then(setUrl);
  }, [id]);
  return url;
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function useAudioBuffer(id?: string) {
  const [buf, setBuf] = useState<AudioBuffer | null>(null);
  useEffect(() => {
    let alive = true;
    if (!id) setBuf(null);
    else loadAudio(id).then((b) => alive && setBuf(b));
    return () => {
      alive = false;
    };
  }, [id]);
  return buf;
}
