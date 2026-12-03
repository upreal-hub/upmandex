"use client";

import { useRef, useState, type FormEvent, type PointerEvent } from "react";
import { centered, cropImageStyle, fieldKeys, fields, parseCrop, type Crop, type Field } from "@/lib/garticdle-fields";
import s from "./game.module.css";

export type WorkshopOC = { name: string; artist: string; art: string; traits: string[]; crop?: Crop };
const special = ["Unknown", "None", "N/A"];
const palette = ["Blue", "Lavender", "Pink", "Gold", "Green", "Black", "White"];

const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

export default function Workshop({ entry, records, save, cancel }: {
  entry?: WorkshopOC;
  records: Partial<Record<Field, string[]>>[];
  save: (form: FormData) => Promise<void>;
  cancel: () => void;
}) {
  const [customField,setCustomField]=useState<Field>();
  const [custom,setCustom]=useState("");
  const [values, setValues] = useState<string[][]>(() => fieldKeys.map((_, i) => entry?.traits[i]?.split(", ").filter(Boolean) ?? []));
  const [art, setArt] = useState(entry?.art ?? "");
  const [pending, setPending] = useState("");
  const [picture,setPicture]=useState<File>();
  const pendingFile=useRef<File|undefined>(undefined);
  const [saving,setSaving]=useState(false);
  const [crop, setCrop] = useState(entry?.crop ?? centered);
  const [draft, setDraft] = useState<Crop>();
  const [decoding, setDecoding] = useState(false);
  const [imageError, setImageError] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const uploadVersion = useRef(0);
  const dragStart = useRef<{ x: number; y: number; crop: Crop } | undefined>(undefined);
  const effective = draft ?? crop;

  function upload(file?: File) {
    if (!file) return;
    const version = ++uploadVersion.current;
    setPending("");
    setDraft(undefined);
    setDecoding(false);
    if (!allowedTypes.includes(file.type) || file.size === 0 || file.size > 4 * 1024 * 1024) {
      setImageError("Choose a PNG, JPEG or WebP image up to 4 MB.");
      return;
    }
    setImageError("");
    setDecoding(true);
    const reader = new FileReader();
    const fail = () => {
      if (version !== uploadVersion.current) return;
      setImageError("This image could not be opened.");
      setDecoding(false);
    };
    reader.onerror = fail;
    reader.onload = () => {
      const source = String(reader.result);
      const image = new Image();
      image.onerror = fail;
      image.onload = () => {
        if (version !== uploadVersion.current) return;
        pendingFile.current=file;
        setPending(source);
        setDraft(parseCrop({ ...centered, ratio: image.naturalWidth / image.naturalHeight }));
        setDecoding(false);
      };
      image.src = source;
    };
    reader.readAsDataURL(file);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start || !draft) return;
    const size = event.currentTarget.clientWidth;
    setDraft(parseCrop({ ...start.crop, x: start.crop.x + (event.clientX - start.x) * 100 / size, y: start.crop.y + (event.clientY - start.y) * 100 / size }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const artist = String(form.get("artist") ?? "").trim();
    const errors: string[] = fieldKeys.filter((_, i) => !values[i].length).map(key => fields[key]);
    if (!name) errors.unshift("OC name");
    if (!artist) errors.unshift("Artist credit");
    if (!art || draft || decoding || imageError) errors.push("Valid portrait with confirmed crop");
    if (!form.has("rights")) errors.push("Illustration rights confirmation");
    setMissing(errors);
    if (errors.length || saving) return;
    form.set("name",name);
    form.set("creator",artist);
    form.set("crop",JSON.stringify(crop));
    form.set("pictureRights","confirmed");
    fieldKeys.forEach((key,index)=>form.set(key,values[index].join(", ")));
    if(picture)form.set("picture",picture);
    setSaving(true);
    try { await save(form); } finally {setSaving(false);}
  }

  return <form className={s.workshop} onSubmit={submit} noValidate>
    <div className={s.editorFields}>
      <fieldset><legend>Identity and credit</legend><div className={s.formColumns}>
        <label>OC name<input name="name" required maxLength={80} defaultValue={entry?.name} /></label>
        <label>Artist credit<input name="artist" required maxLength={80} defaultValue={entry?.artist} /></label>
      </div></fieldset>
      <fieldset><legend>Clues</legend><div className={s.formColumns}>{fieldKeys.map((key, index) => {
        const options = Array.from(new Set([
          ...special, ...records.flatMap(item => item[key] ?? []),
          ...(key === "colors" ? palette : []), ...values[index],
        ].filter(Boolean)));
        return <div key={key} className={s.attributeInput}>
          <label>{fields[key]}<select value="" aria-invalid={missing.includes(fields[key]) || undefined} onChange={event => {
            const value = event.target.value;
            if (!value) return;
            if(value==="__custom__"){setCustomField(key);setCustom("");return;}
            setValues(values.map((items, i) => i !== index ? items : special.includes(value)
              ? [value] : [...items.filter(item => !special.includes(item)), value]));
          }}>
            <option value="">{values[index].length ? "Add or replace a value" : "Choose a value"}</option>
            {options.filter(value => !values[index].includes(value)).map(value => <option key={value}>{value}</option>)}
            <option value="__custom__">Add a custom value…</option>
          </select></label>
          {customField===key&&<div className={s.chips}><input aria-label={"Custom "+fields[key]} value={custom} maxLength={70} onChange={event=>setCustom(event.target.value)} />
            <button type="button" disabled={!custom.trim()||custom.includes(",")} onClick={()=>{
              const value=custom.trim();
              setValues(values.map((items,i)=>i===index?[...new Set([...items.filter(item=>!special.includes(item)),value])]:items));
              setCustomField(undefined);
            }}>Add</button><button type="button" onClick={()=>setCustomField(undefined)}>Cancel</button></div>}
          <div className={s.chips}>{values[index].map(value => <button key={value} type="button" aria-label={`Remove ${value} from ${fields[key]}`} onClick={() => setValues(values.map((items, i) => i === index ? items.filter(item => item !== value) : items))}>{value} ×</button>)}</div>
        </div>;
      })}</div></fieldset>
    </div>
    <fieldset className={s.editorPortrait}><legend>Illustration and crop</legend>
      <label>OC portrait<input type="file" accept={allowedTypes.join(",")} onChange={event => upload(event.target.files?.[0])} /></label>
      {imageError && <p role="alert">{imageError}</p>}
      {decoding && <p role="status">Opening illustration…</p>}
      {(pending || art) && <>
        <div className={s.cropCircle} data-editing={Boolean(draft)} onPointerDown={event => {
          if (!draft) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragStart.current = { x: event.clientX, y: event.clientY, crop: draft };
        }} onPointerMove={move} onLostPointerCapture={() => { dragStart.current = undefined; }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- interactive crop preview */}
          <img src={pending || art} alt="Circular portrait preview" style={cropImageStyle(effective)} draggable={false} />
        </div>
        {draft ? <>
          {(["zoom", "x", "y"] as const).map((key, i) => <label key={key}>{["Zoom", "Horizontal position", "Vertical position"][i]}
            <input type="range" min={key === "zoom" ? 1 : -200} max={key === "zoom" ? 5 : 200} step={key === "zoom" ? .05 : 1}
              value={draft[key]} onChange={event => setDraft(parseCrop({ ...draft, [key]: Number(event.target.value) }))} />
          </label>)}
          <div className={s.chips}>
            <button type="button" onClick={() => setDraft({ ...centered, ratio: draft.ratio })}>Center image</button>
            <button type="button" onClick={() => { setCrop(draft); if (pending) {setArt(pending);setPicture(pendingFile.current);} setPending(""); setDraft(undefined); }}>Confirm crop</button>
            <button type="button" onClick={() => { setPending(""); setDraft(undefined); }}>Cancel crop</button>
          </div>
        </> : <button type="button" onClick={() => setDraft(crop)}>Adjust crop</button>}
      </>}
      <label className={s.rights}><input name="rights" type="checkbox" required /> I own this illustration or have permission to publish it on UPMANDEX.</label>
    </fieldset>
    <div className={s.formActions}>
      {missing.length > 0 && <p role="alert">Complete the required fields: {missing.join(", ")}.</p>}
      <button className={s.primary} disabled={saving}>{entry ? "Save Changes" : "Submit an OC"}</button>{" "}
      <button type="button" onClick={cancel}>Cancel</button>
    </div>
  </form>;
}
