import { useEffect, useState } from "react";
import { ImagePlus, Save, UploadCloud } from "lucide-react";
import { supabase } from "../lib/supabase";
import { defaultSiteContent, siteContentFields } from "../lib/siteContent";
import "./SiteContentEditor.css";

export default function SiteContentEditor() {
  const [values, setValues] = useState<Record<string,string>>(defaultSiteContent);
  const [activeSection, setActiveSection] = useState(siteContentFields[0].section);
  const [busyKey, setBusyKey] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) return;
      const { data, error } = await supabase.from("site_content").select("content_key,content_value");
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

  async function uploadImage(key: string, file?: File) {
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
      const publicUrl = data.publicUrl;
      const { error: saveError } = await supabase.from("site_content").upsert({
        content_key: field.key, label: field.label, section: field.section,
        content_type: "image", content_value: publicUrl, updated_at: new Date().toISOString(),
      }, { onConflict: "content_key" });
      if (saveError) throw saveError;
      setValues(current => ({ ...current, [key]: publicUrl }));
      setNotice(field.label + " uploaded and published successfully.");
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
              <div className="site-editor-image-preview">
                {values[field.key] ? <img src={values[field.key]} alt={field.label} /> : <div><ImagePlus size={24}/><span>No image uploaded</span></div>}
              </div>
              <div className="site-editor-upload-row">
                <label className="site-editor-upload-button"><UploadCloud size={16}/> Choose image<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busyKey === field.key} onChange={event => { const file = event.target.files?.[0]; void uploadImage(field.key,file); event.currentTarget.value = ""; }}/></label>
                <span>JPG, PNG, WebP · Max 10 MB</span>
              </div>
            </> : <>
              {field.type === "textarea" ?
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
