import { useEffect, useState } from "react";
import { ImagePlus, Save, UploadCloud, X, Crop } from "lucide-react";
import { supabase } from "../lib/supabase";
import { defaultSiteContent, siteContentFields } from "../lib/siteContent";
import "./SiteContentEditor.css";

function parseImageSlots(value: string): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(item => typeof item === "string" ? item : "").slice(0, 5);
  } catch { /* Older records stored one image URL as plain text. */ }
  return [value];
}

type CropDraft = { key: string; file: File; preview: string; slot: number; crop: boolean; x: number; y: number };
const frameRatio = (key: string) => key === "editorial_image" ? 0.82 : 1.05;

async function makeOptimizedImage(file: File): Promise<File> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("Could not read selected image.")); });
    const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image optimization is not supported by this browser.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.9));
    let extension = "webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      extension = "jpg";
    }
    if (!blob) throw new Error("Could not optimize this image. Please try another image.");
    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], base + "-optimized." + extension, { type: blob.type });
  } finally { URL.revokeObjectURL(sourceUrl); }
}

async function makeCroppedImage(file: File, ratio: number, x: number, y: number): Promise<File> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("Could not read selected image.")); });
    const sourceRatio = image.naturalWidth / image.naturalHeight;
    let sx = 0, sy = 0, sw = image.naturalWidth, sh = image.naturalHeight;
    if (sourceRatio > ratio) {
      sw = image.naturalHeight * ratio;
      sx = (image.naturalWidth - sw) * (x / 100);
    } else {
      sh = image.naturalWidth / ratio;
      sy = (image.naturalHeight - sh) * (y / 100);
    }
    const scale = Math.min(1, 1800 / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image crop is not supported by this browser.");
    context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Could not prepare cropped image.")), "image/jpeg", 0.92));
    const base = file.name.replace(/\\.[^.]+$/, "") || "image";
    return new File([blob], base + "-cropped.jpg", { type: "image/jpeg" });
  } finally { URL.revokeObjectURL(sourceUrl); }
}

export default function SiteContentEditor() {
  const [values, setValues] = useState<Record<string,string>>(defaultSiteContent);
  const [activeSection, setActiveSection] = useState(siteContentFields[0].section);
  const [busyKey, setBusyKey] = useState("");
  const [notice, setNotice] = useState("");
  const [productOptions, setProductOptions] = useState<Array<{id:string;name:string}>>([]);
  const [cropDraft, setCropDraft] = useState<CropDraft | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) return;
      const { data, error } = await supabase.from("site_content").select("content_key,content_value");
      const { data: products } = await supabase.from("products").select("id,name").eq("is_active", true).order("created_at", { ascending: false });
      if (alive && products) setProductOptions(products.map((product:any)=>({id:String(product.id),name:String(product.name)})));
      if (!alive) return;
      if (error) { setNotice("Could not load saved website content: " + error.message); return; }
      if (data?.length) setValues(current => ({ ...current, ...Object.fromEntries(data.map(row => [row.content_key, row.content_value])) }));
    }
    void load();
    return () => { alive = false; };
  }, []);

  async function saveText(key: string) {
    if (!supabase) return;
    const field = siteContentFields.find(item => item.key === key);
    if (!field) return;
    setBusyKey(key); setNotice("");
    const { error } = await supabase.from("site_content").upsert({
      content_key: field.key, label: field.label, section: field.section,
      content_type: field.type, content_value: values[key] ?? "", updated_at: new Date().toISOString(),
    }, { onConflict: "content_key" });
    if (error) setNotice("Save failed: " + error.message);
    else setNotice(field.label + " saved. Refresh the storefront to see the published change.");
    setBusyKey("");
  }

  async function saveImageAnimation(key: string, animation: string) {
    if (!supabase) return;
    const field = siteContentFields.find(item => item.key === key);
    if (!field) return;
    const settingKey = key + "_animation";
    setBusyKey(settingKey); setNotice("");
    const { error } = await supabase.from("site_content").upsert({
      content_key: settingKey, label: field.label + " slideshow animation",
      section: field.section, content_type: "text", content_value: animation,
      updated_at: new Date().toISOString(),
    }, { onConflict: "content_key" });
    if (error) setNotice("Animation save failed: " + error.message);
    else { setValues(current => ({ ...current, [settingKey]: animation })); setNotice(field.label + " slideshow animation saved."); }
    setBusyKey("");
  }

  async function uploadImage(key: string, file: File, slotIndex: number) {
    if (!supabase) return;
    const field = siteContentFields.find(item => item.key === key);
    if (!field) return;
    setBusyKey(key); setNotice("");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = "site-content/" + key + "-" + Date.now() + "-" + safeName;
      const { error: uploadError } = await supabase.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      const nextImages = parseImageSlots(values[key] ?? "");
      while (nextImages.length <= slotIndex) nextImages.push("");
      nextImages[slotIndex] = data.publicUrl;
      const savedImages = nextImages.slice(0, 5);
      const { error: saveError } = await supabase.from("site_content").upsert({
        content_key: field.key, label: field.label, section: field.section,
        content_type: "image", content_value: JSON.stringify(savedImages), updated_at: new Date().toISOString(),
      }, { onConflict: "content_key" });
      if (saveError) throw saveError;
      setValues(current => ({ ...current, [key]: JSON.stringify(savedImages) }));
      setNotice(field.label + " image " + (slotIndex + 1) + " uploaded and published. Slideshow updated.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Image upload failed."); }
    finally { setBusyKey(""); }
  }

  async function uploadFavicon(file: File | undefined) {
    if (!supabase || !file) return;
    if (!file.type.startsWith("image/")) { setNotice("Please select a valid favicon image."); return; }
    if (file.size > 2 * 1024 * 1024) { setNotice("Favicon must be 2 MB or smaller."); return; }
    setBusyKey("site_favicon"); setNotice("");
    try {
      const path = "site-content/favicon-" + Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      const { error: saveError } = await supabase.from("site_content").upsert({
        content_key: "site_favicon", label: "Website favicon", section: "Website Settings",
        content_type: "image", content_value: data.publicUrl, updated_at: new Date().toISOString(),
      }, { onConflict: "content_key" });
      if (saveError) throw saveError;
      setValues(current => ({ ...current, site_favicon: data.publicUrl }));
      setNotice("Website favicon saved. Refresh the storefront to see the browser-tab icon.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Favicon upload failed."); }
    finally { setBusyKey(""); }
  }

  async function finishCrop() {
    if (!cropDraft) return;
    const draft = cropDraft;
    setCropDraft(null);
    try {
      const finalFile = draft.crop ? await makeCroppedImage(draft.file, frameRatio(draft.key), draft.x, draft.y) : await makeOptimizedImage(draft.file);
      await uploadImage(draft.key, finalFile, draft.slot);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Image crop failed."); }
  }

  const sections = Array.from(new Set(siteContentFields.map(field => field.section)));
  const fields = siteContentFields.filter(field => field.section === activeSection);

  return (
    <section className="site-editor">
      <header className="site-editor-heading">
        <div><span className="admin-section-eyebrow">STOREFRONT CONTENT CONTROL</span><h2>Website editor</h2><p>Update homepage text and non-product images. Changes are saved to the live content database.</p></div>
      </header>
      <article className="site-editor-field site-editor-favicon">
        <div><label>WEBSITE FAVICON</label><p className="site-editor-image-help">Upload the small icon shown in the browser tab. PNG, JPG, WebP, SVG or ICO · Max 2 MB.</p></div>
        <div className="site-editor-favicon-row">
          {values.site_favicon ? <img src={values.site_favicon} alt="Current website favicon" /> : <div className="site-editor-favicon-empty">B</div>}
          <label className="site-editor-upload-button"><UploadCloud size={15}/>{busyKey === "site_favicon" ? "UPLOADING…" : "UPLOAD FAVICON"}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.png,.jpg,.jpeg,.webp,.svg,.ico" disabled={busyKey === "site_favicon"} onChange={event => { void uploadFavicon(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
        </div>
      </article>
      <div className="site-editor-layout">
        <nav className="site-editor-sections" aria-label="Website sections">
          {sections.map(section => <button key={section} className={activeSection === section ? "active" : ""} onClick={() => setActiveSection(section)}>{section}<span>{siteContentFields.filter(field => field.section === section).length}</span></button>)}
        </nav>
        <div className="site-editor-fields">
          {fields.map(field => <article className="site-editor-field" key={field.key}>
            <label htmlFor={"site-content-" + field.key}>{field.label}</label>
            {field.type === "image" ? <>
              <div className="site-editor-image-slots">
                {Array.from({ length: 5 }, (_, index) => {
                  const imageUrl = parseImageSlots(values[field.key] ?? "")[index] ?? "";
                  return <div className="site-editor-image-slot" key={field.key + "-" + index}>
                    <div className="site-editor-image-preview">
                      {imageUrl ? <img src={imageUrl} alt={field.label + " slide " + (index + 1)} /> : <div><ImagePlus size={22}/><span>Image {index + 1}</span><small>Empty slot</small></div>}
                    </div>
                    <label className="site-editor-upload-button"><UploadCloud size={15}/> {busyKey === field.key ? "UPLOADING…" : "UPLOAD " + (index + 1)}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busyKey === field.key} onChange={event => { const file = event.target.files?.[0]; if (file) { if (file.size > 10 * 1024 * 1024) setNotice("Image must be 10 MB or smaller."); else setCropDraft({key:field.key,file,preview:URL.createObjectURL(file),slot:index,crop:false,x:50,y:50}); } event.currentTarget.value = ""; }}/></label>
                  </div>;
                })}
              </div>
              <div className="site-editor-animation-control">
                <label htmlFor={"site-animation-" + field.key}>SLIDESHOW ANIMATION</label>
                <select id={"site-animation-" + field.key} value={values[field.key + "_animation"] || "fade"} disabled={busyKey === field.key + "_animation"} onChange={event => void saveImageAnimation(field.key, event.target.value)}>
                  <option value="fade">Soft Fade</option><option value="slide-left">Slide Left</option><option value="slide-right">Slide Right</option><option value="slide-up">Slide Up</option><option value="zoom-in">Zoom In</option><option value="zoom-out">Zoom Out</option>
                </select>
                <span>{busyKey === field.key + "_animation" ? "SAVING ANIMATION…" : "Animation saves automatically for this image section."}</span>
              </div>
              <p className="site-editor-image-help">Upload up to 5 images. After selecting an image, choose whether to crop it to the website frame or keep the original. On Editorial Feature, clicking the image opens the product selected below.</p>
              <span className="site-editor-image-format">JPG, PNG, WebP or AVIF · Max 10 MB each</span>
            </> : <>
              {field.key.endsWith("_product_id") ? (
                <select id={"site-content-" + field.key} value={values[field.key] ?? ""} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))}>
                  <option value="">No product selected (opens Collections)</option>
                  {productOptions.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
              ) : field.type === "textarea" ?
                <textarea id={"site-content-" + field.key} rows={3} value={values[field.key] ?? ""} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))} /> :
                <input id={"site-content-" + field.key} value={values[field.key] ?? ""} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))} />}
              <button className="site-editor-save" disabled={busyKey === field.key} onClick={() => void saveText(field.key)}><Save size={14}/>{busyKey === field.key ? "SAVING…" : "SAVE TEXT"}</button>
            </>}
          </article>)}
        </div>
      </div>
      {cropDraft && <div className="site-editor-crop-backdrop" role="dialog" aria-modal="true" aria-label="Prepare slideshow image">
        <section className="site-editor-crop-panel">
          <header><div><span className="admin-section-eyebrow">IMAGE FRAME</span><h3>Prepare image {cropDraft.slot + 1}</h3></div><button type="button" onClick={() => { URL.revokeObjectURL(cropDraft.preview); setCropDraft(null); }} aria-label="Close crop editor"><X/></button></header>
          <div className="site-editor-crop-preview" style={{aspectRatio:String(frameRatio(cropDraft.key))}}>
            <img src={cropDraft.preview} alt="Image crop preview" style={{objectFit:"cover",objectPosition:cropDraft.x + "% " + cropDraft.y + "%"}} />
          </div>
          <div className="site-editor-crop-options">
            <label><input type="radio" checked={!cropDraft.crop} onChange={() => setCropDraft(current => current ? {...current,crop:false}:current)}/> Keep framing (auto-optimized)</label>
            <label><input type="radio" checked={cropDraft.crop} onChange={() => setCropDraft(current => current ? {...current,crop:true}:current)}/> Crop to website frame</label>
          </div>
          {cropDraft.crop && <>
            <label className="site-editor-crop-slider">Horizontal position <input type="range" min="0" max="100" value={cropDraft.x} onChange={event => setCropDraft(current => current ? {...current,x:Number(event.target.value)}:current)}/></label>
            <label className="site-editor-crop-slider">Vertical position <input type="range" min="0" max="100" value={cropDraft.y} onChange={event => setCropDraft(current => current ? {...current,y:Number(event.target.value)}:current)}/></label>
          </>}
          <p className="site-editor-image-help">Your framing is preserved unless you choose crop. Homepage images upload as optimized copies (maximum 1800 px, WebP/JPEG); your selected original file on your device is not changed.</p>
          <footer><button type="button" className="site-editor-crop-cancel" onClick={() => { URL.revokeObjectURL(cropDraft.preview); setCropDraft(null); }}>CANCEL</button><button type="button" className="site-editor-save" disabled={!!busyKey} onClick={() => { URL.revokeObjectURL(cropDraft.preview); void finishCrop(); }}><Crop size={14}/>{cropDraft.crop ? "CROP & UPLOAD" : "DONE — UPLOAD ORIGINAL"}</button></footer>
        </section>
      </div>}
      {notice && <p className="admin-message site-editor-notice" role="status">{notice}</p>}
    </section>
  );
}
