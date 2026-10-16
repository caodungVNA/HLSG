import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlannedRoute } from './api';
import { haversine, projectOnLine } from './format';
import type { GeoFix } from './geo';
import type { Lang } from './i18n';

export interface NavState {
  stepIndex: number;
  distToManeuver: number;
  remainingDistance: number;
  remainingDuration: number;
  offRoute: boolean;
  arrived: boolean;
  snapped: { lat: number; lng: number } | null;
}

const OFF_ROUTE_M = 45;
const OFF_ROUTE_FIXES = 3;
const ARRIVE_M = 25;

/** Turn-by-turn progress tracking against the active route, with off-route detection and spoken prompts. */
export function useNavigation(
  route: PlannedRoute | null,
  fix: GeoFix | null,
  opts: { lang: Lang; voice: boolean; onOffRoute: () => void },
): NavState | null {
  const stepAlong = useMemo(() => {
    if (!route) return [];
    return route.steps.map((s) => projectOnLine({ lat: s.lat, lng: s.lng }, route.geometry).along);
  }, [route]);
  const totalLen = useMemo(() => {
    if (!route) return 0;
    let acc = 0;
    for (let i = 0; i + 1 < route.geometry.length; i++)
      acc += haversine({ lat: route.geometry[i][0], lng: route.geometry[i][1] }, { lat: route.geometry[i + 1][0], lng: route.geometry[i + 1][1] });
    return acc;
  }, [route]);

  const [state, setState] = useState<NavState | null>(null);
  const offCount = useRef(0);
  const spoken = useRef(new Set<string>());
  const onOff = useRef(opts.onOffRoute);
  onOff.current = opts.onOffRoute;

  useEffect(() => {
    spoken.current.clear();
    offCount.current = 0;
    setState(null);
  }, [route?.id]);

  useEffect(() => {
    if (!route || !fix) return;
    const proj = projectOnLine(fix, route.geometry);
    const tolerance = OFF_ROUTE_M + Math.min(50, fix.accuracy * 0.5);
    if (proj.dist > tolerance) offCount.current++;
    else offCount.current = 0;
    const offRoute = offCount.current >= OFF_ROUTE_FIXES;

    let stepIndex = 0;
    for (let i = 0; i < stepAlong.length; i++) if (stepAlong[i] <= proj.along + 5) stepIndex = i;
    const next = Math.min(stepIndex + 1, route.steps.length - 1);
    const distToManeuver = Math.max(0, stepAlong[next] - proj.along);
    const remainingDistance = Math.max(0, totalLen - proj.along);
    const remainingDuration = route.duration * (remainingDistance / Math.max(1, totalLen));
    const end = route.geometry[route.geometry.length - 1];
    const arrived = haversine(fix, { lat: end[0], lng: end[1] }) < ARRIVE_M || remainingDistance < ARRIVE_M;

    const seg = route.geometry[proj.index];
    const segNext = route.geometry[Math.min(proj.index + 1, route.geometry.length - 1)];
    setState({
      stepIndex,
      distToManeuver,
      remainingDistance,
      remainingDuration,
      offRoute,
      arrived,
      snapped: proj.dist < tolerance ? nearestOnSegment(fix, seg, segNext) : null,
    });

    if (offRoute) {
      offCount.current = 0;
      onOff.current();
    }

    if (opts.voice) {
      const nextStep = route.steps[next];
      const say = (key: string, text: string) => {
        if (spoken.current.has(key)) return;
        spoken.current.add(key);
        speak(text, opts.lang);
      };
      if (arrived) say('arrive', opts.lang === 'vi' ? 'Bạn đã đến nơi' : 'You have arrived');
      else if (nextStep) {
        const inWords = (m: number) => (opts.lang === 'vi' ? `Sau ${m} mét, ` : `In ${m} meters, `);
        if (distToManeuver < 40) say(`${next}:now`, nextStep.instruction);
        else if (distToManeuver < 180) say(`${next}:150`, inWords(Math.round(distToManeuver / 10) * 10) + lower(nextStep.instruction));
        else if (distToManeuver < 550 && distToManeuver > 400) say(`${next}:500`, inWords(500) + lower(nextStep.instruction));
      }
    }
  }, [fix, route, stepAlong, totalLen, opts.voice, opts.lang]);

  return state;
}

function nearestOnSegment(p: { lat: number; lng: number }, a: [number, number], b: [number, number]) {
  const k = Math.cos((p.lat * Math.PI) / 180);
  const ax = a[1] * k,
    ay = a[0],
    bx = b[1] * k,
    by = b[0],
    px = p.lng * k,
    py = p.lat;
  const dx = bx - ax,
    dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return { lat: ay + t * dy, lng: (ax + t * dx) / k };
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function speak(text: string, lang: Lang) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang === 'vi' ? 'vi' : 'en'));
  if (voice) u.voice = voice;
  u.rate = 1.02;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
