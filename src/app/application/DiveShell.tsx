"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from "react";
import {
  AGE_RANGES, LEVELS_OF_STUDY, PLAYLIST_SONG_MAX_LENGTH, REFERRAL_SOURCES,
  SHORT_ANSWER_MAX_LENGTH, TEXT_MAX_LENGTH, YEAR_LEVELS, validateApplication,
} from "@/lib/applicationSchema";
import OceanCanvas from "./OceanCanvas";

type Field = {
  id: string; label: string; optional?: boolean; placeholder?: string; max?: number;
  type?: "text" | "tel" | "number" | "choice" | "select" | "long" | "pronouns" | "check";
  options?: readonly string[];
  links?: Record<string, string>; // phrases in the label to link, and where to
};
type Screen = { label: string; section: string; title: string; fields: Field[] };

const long = (id: string, label: string, title: string): Screen => ({
  label, section: "Short answers", title, fields: [{ id, label: "Your answer", type: "long" }],
});
const check = (id: string, label: string, optional?: boolean, links?: Field["links"]): Field => ({ id, label, optional, links, type: "check" });

const MLH_POLICIES = "https://github.com/MLH/mlh-policies/blob/main";

function linkedLabel({ label, links = {} }: Field) {
  return label.split(new RegExp(`(${Object.keys(links).join("|")})`)).map((part) =>
    links[part] ? <a key={part} href={links[part]} target="_blank" rel="noopener noreferrer">{part}</a> : part);
}

const questions: Screen[] = [
  { label: "Name", section: "About you", title: "What's your name?", fields: [
    { id: "firstName", label: "First name", placeholder: "Enter your first name" },
    { id: "lastName", label: "Last name", placeholder: "Enter your last name" }] },
  { label: "Age & pronouns", section: "About you", title: "Age and pronouns", fields: [
    { id: "ageRange", label: "Age", type: "choice", options: AGE_RANGES },
    { id: "pronouns", label: "Pronouns", type: "pronouns", options: ["she/her", "he/him", "they/them"] }] },
  { label: "Contact", section: "About you", title: "Contact details", fields: [
    { id: "country", label: "Country of residence", placeholder: "e.g. Canada" },
    { id: "phone", label: "Phone number", type: "tel", placeholder: "e.g. 604-555-0123" }] },
  { label: "School", section: "Studies", title: "Where do you go to school?", fields: [
    { id: "school", label: "School", placeholder: "e.g. University of British Columbia" },
    { id: "levelOfStudy", label: "Level of study", type: "select", options: LEVELS_OF_STUDY }] },
  { label: "Program", section: "Studies", title: "What are you studying?", fields: [
    { id: "major", label: "Major", placeholder: "e.g. Computer Science" },
    { id: "yearLevel", label: "Year level", type: "choice", options: YEAR_LEVELS }] },
  { label: "Experience", section: "Event details", title: "Experience and dietary needs", fields: [
    { id: "hackathonsAttended", label: "How many hackathons have you attended?", type: "number" },
    { id: "dietaryRestrictions", label: "Dietary restrictions", placeholder: "e.g. None, vegetarian, nut allergy" }] },
  { label: "Extras", section: "Event details", title: "Optional details", fields: [
    { id: "referralSource", label: "How did you hear about Hack the Coast?", type: "select", options: REFERRAL_SOURCES, optional: true }] },
  long("whyJoin", "Why join", "Why do you want to join Hack the Coast?"),
  long("hopeToLearn", "Hope to learn", "What do you hope to learn at Hack the Coast?"),
  long("recentChallenge", "A challenge", "Tell us about a recent challenge you faced and how you approached it."),
  long("teamRole", "Team role", "What role do you usually take on in a team?"),
  long("favouriteBodyOfWater", "Favourite water", "What's your favourite body of water, and why?"),
  { label: "Playlist", section: "Short answers", title: "What song would you add to the hackathon playlist?", fields: [
    { id: "playlistSong", label: "Song and artist", placeholder: "Song – Artist", max: PLAYLIST_SONG_MAX_LENGTH, optional: true }] },
  { label: "Consent", section: "Agreements", title: "Agreements", fields: [
    check("consentUbcCoc", "I agree to the UBC Code of Conduct", false, {
      "UBC Code of Conduct": "https://students.ubc.ca/campus-life/student-code-conduct" }),
    check("consentMlhCoc", "I agree to the MLH Code of Conduct", false, {
      "MLH Code of Conduct": `${MLH_POLICIES}/code-of-conduct.md` }),
    check("consentMlhDataSharing", "I authorize MLH to receive my application information, and I agree to the MLH Contest Terms and Privacy Policy", false, {
      "MLH Contest Terms": `${MLH_POLICIES}/contest-terms.md`,
      "Privacy Policy": `${MLH_POLICIES}/privacy-policy.md` }),
    check("consentSusEmails", "I'd like to receive emails from the Science Undergraduate Society", true),
    check("consentPhotos", "I consent to being photographed and recorded at the event", true),
    check("consentMlhMarketing", "I'd like to receive occasional emails from MLH about events and opportunities", true)] },
];

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

type Props = {
  draft: any;
  errors: Record<string, any>;
  locked: boolean;
  submitted: boolean;
  submitting: boolean;
  submitError: string;
  update: (field: any, value: any) => void;
  showErrors: (errors: any) => void;
  onSubmit: () => void;
  onSave: () => void;
};

export default function DiveShell(props: Props) {
  const { draft, errors, locked, submitted, submitting, submitError, update, showErrors, onSubmit, onSave } = props;
  const review = questions.length + 1; // screen 0 is the intro
  const last = submitted ? review + 1 : review;

  const [rawStep, setStep] = useState(() => {
    try { return Number(sessionStorage.getItem("htc-step")) || 0; } catch { return 0; }
  });
  const step = submitted ? review + 1 : Math.min(rawStep, review);
  const [returning, setReturning] = useState(false);
  const [other, setOther] = useState(false);
  const [depth, setDepth] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const position = useRef(0);

  useEffect(() => {
    try { sessionStorage.setItem("htc-step", String(step)); } catch {}
    const view = stage.current!;
    const target = view.children[step] as HTMLElement;
    const offset = () => view.scrollTop + target.getBoundingClientRect().top - view.getBoundingClientRect().top;
    const fromTop = view.scrollTop;
    const from = position.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = still ? 1 : Math.min(2800, 900 + Math.abs(step - from) * 600);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const k = Math.min(1, Math.max(0, (now - start) / duration));
      view.scrollTop = fromTop + (offset() - fromTop) * ease(k);
      position.current = from + (step - from) * ease(k);
      setDepth(Math.round(10935 * (position.current / last) ** 2));
      if (k < 1) frame = requestAnimationFrame(tick);
    });
    const snap = () => { view.scrollTop = offset(); };
    window.addEventListener("resize", snap);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", snap); };
  }, [step, last]);

  // Errors from submitting: pan to the first screen that has one. Clearing an
  // error while typing must not move the screen.
  const errorCount = useRef(0);
  useEffect(() => {
    const count = Object.keys(errors).length;
    const appeared = count > errorCount.current || step === review;
    errorCount.current = count;
    if (!appeared) return;
    const index = questions.findIndex((q) => q.fields.some((f) => f.id in errors));
    if (index >= 0) setStep(index + 1);
  }, [errors]); // eslint-disable-line react-hooks/exhaustive-deps

  function next() {
    const screen = questions[step - 1];
    if (screen && !locked) {
      const result = validateApplication(draft);
      const all: Record<string, any> = result.ok ? {} : result.errors;
      const found: Record<string, any> = {};
      for (const f of screen.fields) if (all[f.id]) found[f.id] = all[f.id];
      if (Object.keys(found).length) return showErrors(found);
    }
    setStep(returning ? review : step + 1);
    setReturning(false);
  }

  function control(f: Field) {
    const value = draft[f.id];
    const set = (v: unknown) => update(f.id, v);
    const common = { id: f.id, "aria-invalid": f.id in errors || undefined };
    if (f.type === "check")
      return <label className="dive-check"><input {...common} type="checkbox" checked={!!value} onChange={(e) => set(e.target.checked)} /><span>{f.links ? linkedLabel(f) : f.label}{!f.optional && " *"}</span></label>;
    if (f.type === "choice" || f.type === "pronouns") {
      const custom = f.type === "pronouns" && (other || (!!value && !f.options!.includes(value)));
      return (
        <>
          <div id={f.id} tabIndex={-1} role="group" aria-label={f.label} className="dive-opts">
            {f.options!.map((o) => (
              <button type="button" key={o} aria-pressed={!custom && value === o} onClick={() => { if (f.type === "pronouns") setOther(false); set(o); }}>{o}</button>
            ))}
            {f.type === "pronouns" && <button type="button" aria-pressed={custom} onClick={() => { setOther(true); set(""); }}>Something else</button>}
          </div>
          {custom && <input aria-label="Your pronouns" placeholder="Your pronouns" maxLength={TEXT_MAX_LENGTH} value={value} onChange={(e) => set(e.target.value)} />}
        </>
      );
    }
    if (f.type === "select")
      return <select {...common} value={value} onChange={(e) => set(e.target.value)}><option value="">Select one</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>;
    if (f.type === "long")
      return <><textarea {...common} rows={6} maxLength={SHORT_ANSWER_MAX_LENGTH} value={value ?? ""} onChange={(e) => set(e.target.value)} /><small>{(value ?? "").length} / {SHORT_ANSWER_MAX_LENGTH}</small></>;
    if (f.type === "number")
      return <input {...common} type="number" min={0} value={value ?? ""} onChange={(e) => set(Number.isFinite(e.target.valueAsNumber) ? e.target.valueAsNumber : null)} />;
    return <input {...common} type={f.type ?? "text"} placeholder={f.placeholder} maxLength={f.max ?? TEXT_MAX_LENGTH} value={value} onChange={(e) => set(e.target.value)} />;
  }

  const show = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : v === "" || v == null ? "—" : String(v));
  const screenClass = (i: number) => ({ className: "dive-screen", inert: step !== i });

  return (
    <div className="dive" data-done={submitted}>
      <style>{css}</style>
      <OceanCanvas posRef={position} last={last} />
      <div className="dive-top">
        <img src="/assets/logo.png" alt="" className="dive-logo" />
        <b>Hack the Coast</b><span>Application</span>
        <img src="/assets/sus-long.png" alt="UBC Science Undergraduate Society" className="dive-sus" />
      </div>

      <nav aria-label="Jump to a question" className="dive-side">
        <b>{depth.toLocaleString("en-US")} m</b>
        {questions.map((q, i) => (
          <div key={q.label} className="dive-stop" data-state={step > i + 1 ? "done" : step === i + 1 ? "current" : undefined}>
            {q.section !== questions[i - 1]?.section && <h3>{q.section}</h3>}
            <button type="button" disabled={submitted} aria-current={step === i + 1 ? "step" : undefined} onClick={() => { setReturning(false); setStep(i + 1); }}>{q.label}</button>
          </div>
        ))}
        <div className="dive-stop" data-state={step === review ? "current" : undefined}>
          <button type="button" disabled={submitted} aria-current={step === review ? "step" : undefined} onClick={() => setStep(review)}>Review</button>
        </div>
      </nav>

      <div ref={stage} className="dive-stage" onKeyDown={(e) => {
        const tag = (e.target as HTMLElement).tagName;
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && tag !== "BUTTON" && tag !== "A" && tag !== "SELECT" && tag !== "TEXTAREA" && step < review) { e.preventDefault(); next(); }
      }}>
        <section {...screenClass(0)}>
          <div className="dive-org"><img src="/assets/sus-round.png" alt="" /><span><b>UBC Science Undergraduate Society</b><br />presents</span></div>
          <h2>Apply to Hack the Coast</h2>
          <p>Hack the Coast is the UBC Science Undergraduate Society&apos;s hackathon. Your progress saves automatically.</p>
          <button type="button" className="dive-go" onClick={next}>Start application</button>
        </section>

        {questions.map((q, i) => (
          <section key={q.label} {...screenClass(i + 1)}>
            <p>Step {i + 1} of {questions.length} · {q.section}</p>
            <h2>{q.title}</h2>
            <fieldset disabled={locked || submitting}>
              {q.fields.map((f) => (
                <div key={f.id} className="dive-field">
                  {f.type !== "check" && <label htmlFor={f.id}>{f.label}{f.optional ? " (optional)" : " *"}</label>}
                  {control(f)}
                  {errors[f.id] && <p role="alert" className="dive-err">{errors[f.id]}</p>}
                </div>
              ))}
            </fieldset>
            <div className="dive-act">
              <button type="button" className="dive-go" onClick={next}>{returning ? "Save and return to review" : i === questions.length - 1 ? "Review application" : "Continue"}</button>
              <button type="button" onClick={() => setStep(i)}>Back</button>
              {!locked && <button type="button" onClick={onSave}>Save progress</button>}
            </div>
          </section>
        ))}

        <section {...screenClass(review)}>
          <h2>Review your application</h2>
          <p>Check your answers, then submit. You can&apos;t edit your application after submitting.</p>
          <dl>
            {questions.flatMap((q, i) => q.fields.map((f) => (
              <div key={f.id}>
                <dt>{f.type === "long" ? q.label : f.label}</dt>
                <dd>{show(draft[f.id])}</dd>
                {!locked && <button type="button" onClick={() => { setReturning(true); setStep(i + 1); }}>Edit</button>}
              </div>
            )))}
          </dl>
          {submitError && <p role="alert" className="dive-err">{submitError}</p>}
          <div className="dive-act">
            {!locked && <button type="button" className="dive-go" disabled={submitting} onClick={onSubmit}>{submitting ? "Submitting…" : "Submit application"}</button>}
            <button type="button" onClick={() => setStep(review - 1)}>Back</button>
          </div>
        </section>

        {submitted && (
          <section {...screenClass(review + 1)}>
            <h2>Application submitted</h2>
            <p>Thanks for applying to Hack the Coast.</p>
            <a href="/status">Check your application status</a>
          </section>
        )}
      </div>
    </div>
  );
}

const css = `
@import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400..700&display=swap");
body { overflow: hidden; }
main:has(.dive) { color: #eef6fa; color-scheme: dark; font-family: "Plus Jakarta Sans", system-ui, sans-serif; }
.dive { position: fixed; inset: 80px 0 0; display: flex; gap: 16px; padding: 0 16px 16px; }
main:has(.dive) > nav { position: fixed; z-index: 10; top: 24px; right: 24px; gap: 20px; }
main:has(.dive) > header { position: fixed; z-index: 10; top: 72px; right: 24px; }
main:has(.dive) > header p[role] { padding: 4px 10px; border-radius: 8px; background: rgb(2 14 26 / .7); }
main:has(.dive) > header h1, main:has(.dive) > header p:not([role]), main:has(.dive) > p[role], main:has(.dive[data-done="true"]) > div[role] { display: none; }
main:has(.dive) > div[role="status"] { position: fixed; z-index: 10; bottom: 8px; left: 16px; right: 16px; margin: 0; background: #102b4b; }
.dive-side { width: 190px; overflow-y: auto; font-size: 13px; }
.dive-side b { display: block; font-size: 32px; color: #ffdeb1; }
.dive-side h3 { position: relative; margin: 0; padding: 10px 0 2px 22px; font-size: 11px; }
.dive-side button { display: block; padding: 3px 8px; border-radius: 6px; }
.dive-side button[aria-current] { background: #ffdeb1; color: #132746; }
.dive-stage { flex: 1; overflow: hidden; container-type: size; }
.dive-screen { box-sizing: border-box; max-width: 640px; height: 100cqh; margin: 0 auto 30vh; overflow-y: auto; padding: 28px; border-radius: 16px; border: 1px solid rgb(238 246 250 / .14); background: rgb(34 39 85 / .42); backdrop-filter: blur(10px); transition: opacity .6s; }
.dive-screen:last-child { margin-bottom: 100vh; }
.dive-screen[inert] { opacity: .12; }
.dive h2 { margin: 6px 0 14px; font-size: 28px; font-weight: 650; }
.dive fieldset { display: grid; gap: 22px; margin-top: 20px; }
.dive-field { display: grid; gap: 8px; }
.dive input:not([type="checkbox"]), .dive select, .dive textarea { width: 100%; padding: 10px 14px; border: 1px solid rgb(238 246 250 / .3); border-radius: 10px; background: rgb(2 14 26 / .35); }
.dive option { background: #04182e; }
.dive-check { display: flex; gap: 12px; align-items: start; }
.dive-check a { text-decoration: underline; }
.dive-opts, .dive-act { display: flex; flex-wrap: wrap; gap: 8px; }
.dive-act { margin-top: 28px; }
.dive-opts button, .dive-act button, .dive-go { min-height: 44px; padding: 0 16px; border-radius: 10px; border: 1px solid rgb(238 246 250 / .3); }
.dive-opts button[aria-pressed="true"] { background: #0173be; }
.dive .dive-go { background: #ffdeb1; color: #132746; font-weight: 600; }
.dive-err { color: #ffa194; font-size: 13px; }
.dive dl div { display: grid; grid-template-columns: 1fr 1.5fr auto; gap: 12px; padding: 8px 0; border-bottom: 1px solid rgb(238 246 250 / .14); font-size: 14px; }
.dive dd { overflow-wrap: anywhere; white-space: pre-wrap; }
.dive-sea { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -10; }
.dive-top { position: fixed; z-index: 5; top: 0; left: 0; right: 0; height: 68px; display: flex; align-items: center; gap: 10px; padding: 0 24px; background: rgb(34 39 85 / .72); backdrop-filter: blur(10px); border-bottom: 1px solid rgb(255 255 255 / .12); }
.dive-top span { font-size: 14px; opacity: .7; border-left: 1px solid rgb(238 246 250 / .3); padding-left: 10px; }
.dive-logo { width: 32px; height: 32px; filter: brightness(0) invert(1); }
.dive-sus { height: 30px; margin-left: auto; margin-right: 260px; }
.dive-org { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; font-size: 14px; }
.dive-org img { width: 44px; height: 44px; }
.dive-side button { position: relative; padding-left: 22px; }
.dive-side button::before { content: ""; position: absolute; left: 6px; top: 50%; width: 9px; height: 9px; translate: 0 -50%; border-radius: 50%; background: #123a56; box-shadow: 0 0 0 2px rgb(255 255 255 / .35); }
.dive-side button[aria-current]::before { background: #fff; box-shadow: 0 0 0 3px #fff; }
.dive .dive-side button[aria-current] { background: none; color: #fff; font-weight: 600; }
/* Timeline line: one segment per heading and button, so it runs unbroken from the first dot to Review. Cream up to the current step. */
.dive-side h3::before, .dive-side button::after { content: ""; position: absolute; left: 9.5px; top: 0; bottom: 0; width: 2px; background: rgb(255 255 255 / .18); }
.dive-side button::before { z-index: 1; }
.dive-side h3 { color: rgb(238 246 250 / .6); }
.dive-stop:first-of-type h3::before { display: none; }
.dive-stop:first-of-type button::after { top: 50%; }
.dive-stop:last-of-type button::after { bottom: 50%; }
.dive-stop[data-state] h3::before, .dive-stop[data-state="done"] button::after { background: #ffdeb1; }
.dive-stop[data-state="current"] button::after { background: linear-gradient(#ffdeb1 50%, rgb(255 255 255 / .18) 50%); }
.dive-stop:last-of-type[data-state="current"] button::after { background: #ffdeb1; }
.dive input:focus, .dive select:focus, .dive textarea:focus { outline: none; border-color: #5fb4ea; box-shadow: 0 0 0 3px rgb(1 115 190 / .35); }
@media (max-width: 1200px) { .dive { top: 112px; } }
@media (max-width: 1100px) { .dive-sus { display: none; } }
@media (max-width: 600px) { .dive-top b, .dive-top span { display: none; } }
@media (max-width: 820px) { .dive-side { display: none; } }
`;
