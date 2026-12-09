import { useEffect, useState } from "react";
import { ImagePlus, Save, UploadCloud } from "lucide-react";
import { supabase } from "../lib/supabase";
import { defaultSiteContent, siteContentFields } from "../lib/siteContent";
import "./SiteContentEditor.css";

function parseImageSlots(value: string): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(item => typeof item === "string" ? item : "").slice(0, 5);
  } catch {
    // Older records stored one image URL as plain text.
  }
  return [value];
}

export default function SiteContentEditor() {
  const [values, setValues] = useState<Record<string,string>>(defaultSiteContent);
  const [activeSection, setActiveSection] = useState(siteContentFields[0].section);
  const [busyKey, setBusyKey] = useState("");
  const [notice, setNotice] = useState("");
  const [productOptions, setProductOptions] = useState<Array<{id:string;name:string}>>([]);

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
      content_key: settingKey,
      label: field.label + " slideshow animation",
      section: field.section,
      content_type: "text",
      content_value: animation,
      updated_at: new Date().toISOString(),
    }, { onConflict: "content_key" });
    if (error) {
      setNotice("Animation save failed: " + error.message);
    } else {
      setValues(current => ({ ...current, [settingKey]: animation }));
      setNotice(field.label + " slideshow animation saved.");
    }
    setBusyKey("");
  }

  async function uploadImage(key: string, file: File | undefined, slotIndex: number) {
    if (!supabase || !file) return;
    const field = siteContentFields.find(item => item.key === key);
    if (!field || !file.type.startsWith("image/")) { setNotice("Please select a valid image file."); return; }
    if (file.size > 10 * 1024 * 1024) { setNotice("Image must be 10 MB or smaller."); return; }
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
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setBusyKey("");
    }
  }

  const sections = Array.from(new Set(siteContentFields.map(field => field.section)));
  const fields = siteContentFields.filter(field => field.section === activeSection);

  return (
    <section className="site-editor">
      <header className="site-editor-heading">
        <div><span className="admin-section-eyebrow">STOREFRONT CONTENT CONTROL</span><h2>Website editor</h2><p>Update homepage text and non-product images. Changes are saved to the live content database.</p></div>
      </header>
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
                    <label className="site-editor-upload-button"><UploadCloud size={15}/> {busyKey === field.key ? "UPLOADING…" : "UPLOAD " + (index + 1)}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busyKey === field.key} onChange={event => { const file = event.target.files?.[0]; void uploadImage(field.key, file, index); event.currentTarget.value = ""; }}/></label>
                  </div>;
                })}
              </div>
              <div className="site-editor-animation-control">
                <label htmlFor={"site-animation-" + field.key}>SLIDESHOW ANIMATION</label>
                <select
                  id={"site-animation-" + field.key}
                  value={values[field.key + "_animation"] || "fade"}
                  disabled={busyKey === field.key + "_animation"}
                  onChange={event => void saveImageAnimation(field.key, event.target.value)}
                >
                  <option value="fade">Soft Fade</option>
                  <option value="slide-left">Slide Left</option>
                  <option value="slide-right">Slide Right</option>
                  <option value="slide-up">Slide Up</option>
                  <option value="zoom-in">Zoom In</option>
                  <option value="zoom-out">Zoom Out</option>
                </select>
                <span>{busyKey === field.key + "_animation" ? "SAVING ANIMATION…" : "Animation saves automatically for this image section."}</span>
              </div>
              <p className="site-editor-image-help">Upload up to 5 images. They automatically slide on the live website every few seconds. On Editorial Feature, clicking the image opens the product selected below.</p>
              <span className="site-editor-image-format">JPG, PNG, WebP or AVIF · Max 10 MB each</span>
            </> : <>
              {field.key === "editorial_product_id" ? (
                <select id={"site-content-" + field.key} value={values[field.key] ?? ""} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))}>
                  <option value="">Open Collections (no specific product)</option>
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
      {notice && <p className="admin-message site-editor-notice" role="status">{notice}</p>}
    </section>
  );
}
