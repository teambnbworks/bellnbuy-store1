import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { ArrowLeft, ImagePlus, LogOut, Package, RefreshCw, ShieldCheck, Star, Trash2, Globe, BellRing } from "lucide-react";
import "./AdminDashboard.css";
import SiteContentEditor from "./SiteContentEditor";

type AdminProduct = {
  id: string; name: string; slug: string; description: string; category: string;
  price: number; compare_at_price: number | null; material: string;
  sizes: string[]; colors: string[]; images: string[]; stock: number;
  is_active: boolean; is_new_arrival: boolean;
};
type AdminOrder = {
  id: string; order_number: string; customer_name: string; customer_email?: string | null; customer_phone: string;
  delivery_address: string; delivery_area?: string | null; delivery_city: string; delivery_province: string;
  subtotal: number; delivery_fee: number; total_amount: number; payment_method?: string | null;
  customer_note?: string | null; status: string; created_at: string;
  terms_accepted: boolean; terms_accepted_at?: string | null;
  whatsapp_confirmation_sent_at?: string | null; advance_payment_received: boolean;
  advance_payment_amount: number; advance_payment_received_at?: string | null; order_closed_at?: string | null;
};
type AdminOrderItem = {
  id: string; order_id: string; product_name: string; size: string; color: string;
  quantity: number; unit_price: number; total_price: number;
};
type AdminReview = {
  id: string; customer_name: string; rating: number; review_text: string;
  is_approved: boolean; created_at: string; product_id: string;
  products?: { name: string } | null;
};
type DropNotification = { id: string; contact: string; contact_type: "email" | "whatsapp"; created_at: string };

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

const emptyProduct = {
  name: "", slug: "", description: "", category: "Oversized Tees",
  price_pkr: "1349", compare_at_price_pkr: "",
  sizes: "S, M, L, XL", colors: "Black, White", in_stock: true,
  is_active: true, is_new_arrival: true,
};

export default function AdminDashboard({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("teambnbworks@gmail.com");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"products" | "upload" | "orders" | "reviews" | "website" | "notifications">("products");
  const [productSearch, setProductSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<"all" | "new" | "confirmed" | "processing" | "shipped" | "delivered" | "closed" | "cancelled">("all");
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [orderItems, setOrderItems] = useState<AdminOrderItem[]>([]);
  const [salesResetAt, setSalesResetAt] = useState("1970-01-01T00:00:00.000Z");
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [dropNotifications, setDropNotifications] = useState<DropNotification[]>([]);
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [keptImages, setKeptImages] = useState<string[]>([]);

  async function loadDashboard() {
    if (!supabase) return;
    setBusy(true);
    const [p, o, oi, r, notifications] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("order_items").select("*").order("created_at", { ascending: true }).limit(500),
      supabase.from("reviews").select("*, products(name)").order("created_at", { ascending: false }).limit(100),
      supabase.from("drop_notifications").select("*").order("created_at", { ascending: false }).limit(500),
    ]);
    if (p.error) setMessage(p.error.message); else setProducts((p.data ?? []) as AdminProduct[]);
    if (o.error) setMessage(o.error.message); else setOrders((o.data ?? []) as AdminOrder[]);
    if (oi.error) setMessage(oi.error.message); else setOrderItems((oi.data ?? []) as AdminOrderItem[]);
    if (r.error) setMessage(r.error.message); else setReviews((r.data ?? []) as AdminReview[]);
    if (notifications.error) setMessage(notifications.error.message); else setDropNotifications((notifications.data ?? []) as DropNotification[]);
    const settings = await supabase.from("admin_sales_settings").select("sales_reset_at").eq("id", true).maybeSingle();
    if (settings.error) setMessage(settings.error.message); else if (settings.data?.sales_reset_at) setSalesResetAt(settings.data.sales_reset_at);
    setBusy(false);
  }

  useEffect(() => {
    let alive = true;
    async function checkSession() {
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      const current = data.session?.user;
      if (!alive || !current) return;
      setUserEmail(current.email ?? "");
      if (current.app_metadata?.role === "admin") {
        setIsAdmin(true);
        await loadDashboard();
      }
    }
    void checkSession();
    return () => { alive = false; };
  }, []);

  async function becomeAdmin() {
    if (!supabase) return;
    const { error } = await supabase.functions.invoke("claim-admin", { body: {} });
    if (error) throw error;
    const { data, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) throw refreshError;
    if (data.user?.app_metadata?.role !== "admin") throw new Error("Admin role could not be verified. Please sign out and sign in again.");
    setUserEmail(data.user.email ?? "");
    setIsAdmin(true);
    await loadDashboard();
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setMessage(error.message); setBusy(false); return; }
    try { await becomeAdmin(); }
    catch (err) { setMessage(err instanceof Error ? err.message : "Admin verification failed"); }
    setBusy(false);
  }

  async function signUp() {
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) setMessage(error.message);
    else if (data.session) {
      try { await becomeAdmin(); } catch (err) { setMessage(err instanceof Error ? err.message : "Admin verification failed"); }
    } else {
      setMessage("Account created. Verify your email, then sign in here to activate the administrator account.");
    }
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsAdmin(false); setUserEmail(""); setPassword("");
  }

  function editProduct(product: AdminProduct) {
    setTab("upload");
    setEditingId(product.id);
    setForm({
      name: product.name, slug: product.slug, description: product.description,
      category: product.category, price_pkr: String(product.price),
      compare_at_price_pkr: product.compare_at_price ? String(product.compare_at_price) : "",
      sizes: product.sizes.join(", "), colors: product.colors.join(", "),
      in_stock: Number(product.stock) > 0, is_active: product.is_active, is_new_arrival: product.is_new_arrival,
    });
    setKeptImages([...(product.images ?? [])].slice(0, 10));
    setImageFiles([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    try {
      const invalidImage = imageFiles.find(file => !ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_SIZE);
      if (invalidImage) throw new Error("Use JPG, PNG, WebP, AVIF or GIF images up to 10 MB each.");
      const images = [...keptImages];
      for (const imageFile of imageFiles) {
        const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from("product-images").upload(path, imageFile, { upsert: false });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("product-images").getPublicUrl(path);
        images.push(data.publicUrl);
      }
      if (images.length > 10) throw new Error("A product can have a maximum of 10 images.");
      const payload = {
        name: form.name.trim(), slug: (form.slug || form.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        description: form.description.trim(), category: form.category,
        price: Number(form.price_pkr), compare_at_price: form.compare_at_price_pkr ? Number(form.compare_at_price_pkr) : null, product_type: "T-Shirt",
        material: editingId ? (products.find(product => product.id === editingId)?.material ?? "Premium Cotton · 240 GSM") : "Premium Cotton · 240 GSM",
        sizes: form.sizes.split(",").map(x => x.trim()).filter(Boolean),
        colors: form.colors.split(",").map(x => x.trim()).filter(Boolean),
        stock: form.in_stock ? 999999 : 0, images, is_active: form.is_active, is_new_arrival: form.is_new_arrival,
        updated_at: new Date().toISOString(),
      };
      const result = editingId
        ? await supabase.from("products").update(payload).eq("id", editingId)
        : await supabase.from("products").insert(payload);
      if (result.error) throw result.error;
      setForm(emptyProduct); setEditingId(null); setImageFiles([]); setKeptImages([]);
      setMessage("Product saved successfully. The storefront catalogue will refresh automatically.");
      setTab("products");
      await loadDashboard();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save product"); }
    setBusy(false);
  }

  async function deleteProduct(id: string) {
    if (!supabase || !window.confirm("Delete this product? This cannot be undone.")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) setMessage(error.message); else await loadDashboard();
  }

  async function deleteOrder(order: AdminOrder) {
    if (!supabase || !window.confirm(`Permanently delete order ${order.order_number}? Customer details, payment/status history and all its product line items will also be deleted. This cannot be undone.`)) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_delete_order_with_history", { p_order_id: order.id });
    setBusy(false);
    if (error) { setMessage(`Could not delete order: ${error.message}`); window.alert(`Order delete failed: ${error.message}`); return; }
    if (!data) { setMessage("Order was not deleted. It may already be removed or you may not have admin permission."); return; }
    setMessage(`Order ${order.order_number} and its complete history have been deleted.`);
    await loadDashboard();
  }

  async function resetSalesTotal() {
    if (!supabase || !window.confirm("Reset the CLOSED SALES counter to Rs. 0? All orders and their history will remain unchanged. Only orders closed after this reset will count in the counter.")) return;
    const resetAt = new Date().toISOString();
    const { error } = await supabase.from("admin_sales_settings").update({ sales_reset_at: resetAt, updated_at: resetAt }).eq("id", true);
    if (error) { setMessage(error.message); return; }
    setSalesResetAt(resetAt);
    setMessage("Sales counter reset to Rs. 0. All order history is safe.");
    await loadDashboard();
  }

  async function changeOrderStatus(order: AdminOrder, status: string) {
    if (!supabase) return;
    if (status === "confirmed" && !order.advance_payment_received) { setMessage("Advance payment receive aur verify karne ke baad hi order confirm karein."); return; }
    if (status === "delivered" && !order.advance_payment_received) { setMessage("Advance payment verify kiye baghair order delivered mark nahi ho sakta."); return; }
    const { error } = await supabase.from("orders").update({ status, updated_at: new Date().toISOString() }).eq("id", order.id);
    if (error) { setMessage(error.message); return; }
    setMessage("Order status updated successfully.");
    await loadDashboard();
  }

  async function markWhatsAppSent(order: AdminOrder) {
    if (!supabase) return;
    const { error } = await supabase.from("orders").update({ whatsapp_confirmation_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", order.id);
    if (error) { setMessage(error.message); return; }
    setMessage("WhatsApp confirmation marked as sent.");
    await loadDashboard();
  }

  async function markAdvanceReceived(order: AdminOrder) {
    if (!supabase) return;
    if (!order.whatsapp_confirmation_sent_at) { setMessage("Pehle WhatsApp confirmation send karein."); return; }
    const amount = Math.ceil(Number(order.total_amount) / 2);
    const { error } = await supabase.from("orders").update({ advance_payment_received: true, advance_payment_amount: amount, advance_payment_received_at: new Date().toISOString(), status: "confirmed", updated_at: new Date().toISOString() }).eq("id", order.id);
    if (error) { setMessage(error.message); return; }
    setMessage("50% advance marked received. Order confirmed.");
    await loadDashboard();
  }

  async function closeOrder(order: AdminOrder) {
    if (!supabase) return;
    if (order.status !== "delivered" || !order.advance_payment_received) { setMessage("Order close karne se pehle advance verify aur delivery complete karein."); return; }
    const { error } = await supabase.from("orders").update({ order_closed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", order.id);
    if (error) { setMessage(error.message); return; }
    setMessage("Order closed. Sales total updated.");
    await loadDashboard();
  }

  async function moderateReview(id: string, approved: boolean) {
    if (!supabase) return;
    const { error } = await supabase.from("reviews").update({ is_approved: approved }).eq("id", id);
    if (error) setMessage(error.message); else await loadDashboard();
  }

  if (!supabase) return <div className="admin-overlay"><section className="admin-panel"><button className="admin-back" onClick={onClose}><ArrowLeft /> Back to store</button><h1>Admin setup required</h1><p>Add your Supabase URL and publishable key to the Codespace environment file to enable the dashboard.</p></section></div>;

  if (!isAdmin) return (
    <div className="admin-overlay">
      <section className="admin-auth-card">
        <button className="admin-back" onClick={onClose}><ArrowLeft /> Back to store</button>
        <ShieldCheck size={34} />
        <span className="admin-kicker">BELLnBUY / SECURE ACCESS</span>
        <h1>Store administration.</h1>
        <p>Sign in with the authorised store email. Only teambnbworks@gmail.com can receive administrator access.</p>
        <form onSubmit={signIn}>
          <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required /></label>
          <button className="admin-primary" disabled={busy}>{busy ? "PLEASE WAIT…" : "SIGN IN"}</button>
        </form>
        <button className="admin-secondary" onClick={() => void signUp()}>Create first admin account</button>
        {message && <p className="admin-message">{message}</p>}
      </section>
    </div>
  );

  return (
    <div className="admin-overlay">
      <section className="admin-panel">
        <header className="admin-header">
          <div><span className="admin-kicker">BELLnBUY / CONTROL ROOM</span><h1>Store dashboard.</h1><p>{userEmail}</p></div>
          <div className="admin-header-actions"><button onClick={() => void loadDashboard()}><RefreshCw size={16} /> Refresh</button><button onClick={() => void signOut()}><LogOut size={16} /> Sign out</button><button onClick={onClose}><ArrowLeft size={16} /> Store</button></div>
        </header>
        {message && <div className="admin-message">{message}</div>}
        <nav className="admin-tabs">
          <button className={tab === "products" ? "active" : ""} onClick={() => setTab("products")}><Package size={16} /> Products ({products.length})</button>
          <button className={tab === "upload" ? "active" : ""} onClick={() => { setTab("upload"); setEditingId(null); setForm(emptyProduct); setKeptImages([]); setImageFiles([]); }}><ImagePlus size={16} /> New Upload</button>
          <button className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Orders ({orders.length})</button>
          <button className={tab === "reviews" ? "active" : ""} onClick={() => setTab("reviews")}><Star size={16} /> Reviews ({reviews.filter(r => !r.is_approved).length} pending)</button>
          <button className={tab === "notifications" ? "active" : ""} onClick={() => setTab("notifications")}><BellRing size={16} /> Drop List ({dropNotifications.length})</button>
          <button className={tab === "website" ? "active" : ""} onClick={() => setTab("website")}><Globe size={16} /> Website Editor</button>
        </nav>
        {tab === "products" && <section className="admin-product-list admin-product-list-full">
          <div className="admin-section-heading"><div><span className="admin-section-eyebrow">STORE CATALOGUE</span><h2>All products</h2><p>{products.length} products in your store</p></div><button className="admin-new-upload" onClick={() => { setTab("upload"); setEditingId(null); setForm(emptyProduct); setKeptImages([]); setImageFiles([]); }}><ImagePlus size={17} /> NEW UPLOAD</button></div>
          <input className="admin-search" type="search" placeholder="Search products by name, category or SKU…" value={productSearch} onChange={e => setProductSearch(e.target.value)} />
          <div className="admin-product-table">
            <div className="admin-product-table-head"><span>PRODUCT</span><span>PRICE</span><span>AVAILABILITY</span><span>VISIBILITY</span><span>ACTIONS</span></div>
            {products.filter(product => [product.name, product.category, product.slug].join(" ").toLowerCase().includes(productSearch.trim().toLowerCase())).map(product => <article key={product.id} className="admin-product-row admin-product-row-full">
              <div className="admin-product-info">{product.images?.[0] ? <img src={product.images[0]} alt={product.name} /> : <div className="admin-product-placeholder"><Package size={20} /></div>}
                <div className="admin-product-name"><strong>{product.name}</strong><span>{product.category} · {product.sizes?.join(" / ") || "Sizes not set"}</span></div>
              </div>
              <strong className="admin-product-price">Rs. {Number(product.price).toLocaleString("en-PK")}</strong>
              <span className={product.stock > 0 ? "admin-stock" : "admin-stock-low"}>{product.stock > 0 ? "IN STOCK" : "OUT OF STOCK"}</span>
              <span className={product.is_active ? "admin-visibility-live" : "admin-visibility-hidden"}>{product.is_active ? "LIVE" : "HIDDEN"}{product.is_new_arrival ? " · NEW" : ""}</span>
              <div className="admin-product-actions"><button onClick={() => editProduct(product)}>EDIT</button><button className="danger" onClick={() => void deleteProduct(product.id)} aria-label={`Delete ${product.name}`}><Trash2 size={15} /></button></div>
            </article>)}
            {products.length > 0 && products.filter(product => [product.name, product.category, product.slug].join(" ").toLowerCase().includes(productSearch.trim().toLowerCase())).length === 0 && <p className="admin-empty-state">No products match your search.</p>}
            {products.length === 0 && <p className="admin-empty-state">No products yet. Use New Upload to add your first product.</p>}
          </div>
        </section>}
        {tab === "upload" && <div className="admin-products-layout admin-upload-layout">
          <form className="admin-product-form" onSubmit={saveProduct}>
            <div className="admin-section-heading"><div><span className="admin-section-eyebrow">PRODUCT MANAGEMENT</span><h2>{editingId ? "Edit product" : "New product upload"}</h2><p>Upload product details and up to 10 images</p></div><button type="button" className="admin-upload-back" onClick={() => { setTab("products"); setEditingId(null); setForm(emptyProduct); setKeptImages([]); setImageFiles([]); }}>BACK TO PRODUCTS</button></div>
            <label>Product name<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} /></label>
            <label>Slug<input value={form.slug} onChange={e => setForm({...form,slug:e.target.value})} placeholder="Auto-generated if blank" /></label>
            <label>Description<textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})} /></label>
            <div className="admin-form-row"><label>Price (PKR)<input type="number" min="0" required value={form.price_pkr} onChange={e => setForm({...form,price_pkr:e.target.value})} /></label><label>Compare price<input type="number" min="0" value={form.compare_at_price_pkr} onChange={e => setForm({...form,compare_at_price_pkr:e.target.value})} /></label></div>
            <div className="admin-form-row"><label>Category<input value={form.category} onChange={e => setForm({...form,category:e.target.value})} /></label><fieldset className="admin-stock-choice"><legend>Availability</legend><label><input type="radio" name="product-availability" checked={form.in_stock} onChange={() => setForm({...form,in_stock:true})} /> In Stock</label><label><input type="radio" name="product-availability" checked={!form.in_stock} onChange={() => setForm({...form,in_stock:false})} /> Out of Stock</label></fieldset></div>
            <label>Sizes (comma separated)<input value={form.sizes} onChange={e => setForm({...form,sizes:e.target.value})} /></label>
            <label>Colours (comma separated)<input value={form.colors} onChange={e => setForm({...form,colors:e.target.value})} /></label>
            <div className="admin-image-manager">
              <label className="admin-file-label"><ImagePlus size={17} /> Product images (up to 10)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple onChange={e => {
                const selected = Array.from(e.target.files ?? []);
                const valid = selected.filter(file => ALLOWED_IMAGE_TYPES.has(file.type) && file.size <= MAX_IMAGE_SIZE);
                const available = Math.max(0, 10 - keptImages.length - imageFiles.length);
                setImageFiles(current => [...current, ...valid].slice(0, 10 - keptImages.length));
                if (valid.length !== selected.length) setMessage("Only JPG, PNG, WebP, AVIF or GIF images up to 10 MB each are accepted.");
                else if (valid.length > available) setMessage(`Only ${available} more image(s) can be added. Maximum is 10.`);
                else setMessage("");
                e.currentTarget.value = "";
              }} /></label>
              <p className="admin-image-help">{keptImages.length + imageFiles.length} / 10 images selected. First image is the cover photo.</p>
              <div className="admin-image-preview-grid">
                {keptImages.map((url, index) => <div className="admin-image-preview" key={url}>
                  <img src={url} alt={`Product image ${index + 1}`} />
                  <span>{index === 0 ? "COVER" : `IMAGE ${index + 1}`}</span>
                  <div>
                    <button type="button" disabled={index === 0} onClick={() => setKeptImages(current => current.map((item, i) => i === index ? current[index - 1] : i === index - 1 ? current[index] : item))}>←</button>
                    <button type="button" disabled={index === keptImages.length - 1} onClick={() => setKeptImages(current => current.map((item, i) => i === index ? current[index + 1] : i === index + 1 ? current[index] : item))}>→</button>
                    <button type="button" className="remove" onClick={() => setKeptImages(current => current.filter((_, i) => i !== index))}>×</button>
                  </div>
                </div>)}
                {imageFiles.map((file, index) => <div className="admin-image-preview" key={`${file.name}-${index}`}>
                  <img src={URL.createObjectURL(file)} alt={file.name} />
                  <span>{`NEW ${index + 1}`}</span>
                  <div><button type="button" className="remove" onClick={() => setImageFiles(current => current.filter((_, i) => i !== index))}>×</button></div>
                </div>)}
              </div>
            </div>
            <label className="admin-check"><input type="checkbox" checked={form.is_active} onChange={e => setForm({...form,is_active:e.target.checked})} /> Visible on storefront</label>
            <label className="admin-check"><input type="checkbox" checked={form.is_new_arrival} onChange={e => setForm({...form,is_new_arrival:e.target.checked})} /> Show in New Arrivals</label>
            <button className="admin-primary" disabled={busy}>{busy ? "SAVING…" : editingId ? "UPDATE PRODUCT" : "ADD PRODUCT"}</button>
            {editingId && <button type="button" className="admin-secondary" onClick={() => {setEditingId(null);setForm(emptyProduct);setKeptImages([]);setImageFiles([]);}}>Cancel editing</button>}
          </form>
        </div>}
        {tab === "orders" && <div className="admin-order-workspace">
          <div className="admin-section-heading"><div><span className="admin-section-eyebrow">ORDER MANAGEMENT</span><h2>Orders overview</h2><p>Track every customer order from arrival to delivery</p></div><div className="admin-order-heading-actions"><span className="admin-order-updated">{orders.length} total orders</span><button className="admin-reset-sales" onClick={() => void resetSalesTotal()}>RESET SALES TOTAL</button></div></div>
          <div className="admin-order-stats">
            <article><span>TOTAL ORDERS</span><strong>{orders.length}</strong><small>All customer orders</small></article>
            <article><span>NEW ORDERS</span><strong>{orders.filter(o => o.status === "new").length}</strong><small>Need your attention</small></article>
            <article><span>CONFIRMED</span><strong>{orders.filter(o => o.status === "confirmed").length}</strong><small>Accepted orders</small></article>
            <article><span>PENDING / PROCESSING</span><strong>{orders.filter(o => o.status === "processing").length}</strong><small>Being prepared</small></article>
            <article><span>SHIPPED</span><strong>{orders.filter(o => o.status === "shipped").length}</strong><small>On the way</small></article>
            <article><span>DONE / DELIVERED</span><strong>{orders.filter(o => o.status === "delivered").length}</strong><small>Completed orders</small></article>
            <article className="admin-order-value-card"><span>CLOSED SALES</span><strong>Rs. {orders.filter(o => Boolean(o.order_closed_at) && new Date(o.order_closed_at as string).getTime() > new Date(salesResetAt).getTime()).reduce((sum,o) => sum + Number(o.total_amount || 0),0).toLocaleString("en-PK")}</strong><small>Closed since {new Date(salesResetAt).getTime() > 0 ? new Date(salesResetAt).toLocaleDateString("en-PK") : "start"} · Old history stays saved</small></article>
            <article><span>ADVANCE RECEIVED</span><strong>{orders.filter(o => o.advance_payment_received).length}</strong><small>50% payment verified</small></article>
          </div>
          <div className="admin-order-filters" aria-label="Filter orders by status">
            {[{key:"all",label:"All orders"},{key:"new",label:"New"},{key:"confirmed",label:"Confirmed"},{key:"processing",label:"Processing"},{key:"shipped",label:"Shipped"},{key:"delivered",label:"Delivered"},{key:"closed",label:"Closed"},{key:"cancelled",label:"Cancelled"}].map(filter => <button key={filter.key} className={orderFilter === filter.key ? "active" : ""} onClick={() => setOrderFilter(filter.key as typeof orderFilter)}>{filter.label}<span>{filter.key === "all" ? orders.length : filter.key === "closed" ? orders.filter(o => Boolean(o.order_closed_at)).length : orders.filter(o => o.status === filter.key).length}</span></button>)}
          </div>
          <div className="admin-order-list admin-order-list-board">
            <div className="admin-order-list-heading"><h3>{({all:"All orders",new:"New orders",confirmed:"Confirmed orders",processing:"Processing orders",shipped:"Shipped orders",delivered:"Delivered orders",closed:"Closed orders",cancelled:"Cancelled orders"} as Record<string,string>)[orderFilter]}</h3><span>{orders.filter(order => orderFilter === "all" || (orderFilter === "closed" ? Boolean(order.order_closed_at) : order.status === orderFilter)).length} orders</span></div>
            {orders.filter(order => orderFilter === "all" || (orderFilter === "closed" ? Boolean(order.order_closed_at) : order.status === orderFilter)).length === 0 && <p className="admin-empty-state">No orders in this section yet.</p>}
            {orders.filter(order => orderFilter === "all" || (orderFilter === "closed" ? Boolean(order.order_closed_at) : order.status === orderFilter)).map(order => {
              const items = orderItems.filter(item => item.order_id === order.id);
              const statusLabel = ({new:"NEW",confirmed:"CONFIRMED",processing:"PENDING",shipped:"SHIPPED",delivered:"DONE",cancelled:"CANCELLED"} as Record<string,string>)[order.status] ?? order.status.toUpperCase();
              return <article className="admin-order-card admin-order-card-detailed" key={order.id}>
                <div className="admin-order-main">
                  <div className="admin-order-heading"><strong>{order.order_number}</strong><span className={`admin-order-status status-${order.status}`}>{statusLabel}</span><span className="admin-order-date">{new Date(order.created_at).toLocaleString()}</span></div>
                  <div className="admin-order-customer"><strong>{order.customer_name}</strong><span>{order.customer_phone}</span>{order.customer_email && <span>{order.customer_email}</span>}</div>
                  <span>{[order.delivery_address, order.delivery_area, order.delivery_city].filter(Boolean).join(", ")}</span>
                  <span className="admin-order-terms">Terms accepted: {order.terms_accepted ? "YES" : "NO"}{order.terms_accepted_at ? " · " + new Date(order.terms_accepted_at).toLocaleString() : ""}</span>
                  <div className="admin-payment-tracking"><span>WhatsApp confirmation: <strong>{order.whatsapp_confirmation_sent_at ? "SENT" : "NOT SENT"}</strong></span><span>50% advance: <strong>{order.advance_payment_received ? "RECEIVED · Rs. " + Number(order.advance_payment_amount).toLocaleString("en-PK") : "PENDING · Rs. " + Math.ceil(Number(order.total_amount)/2).toLocaleString("en-PK")}</strong></span><span>Order closure: <strong>{order.order_closed_at ? "CLOSED" : "OPEN"}</strong></span></div>
                  {order.customer_note && <span className="admin-order-note">Note: {order.customer_note}</span>}
                  <div className="admin-order-items"><strong>Ordered products ({items.length})</strong>{items.length === 0 ? <span>Product details not found for this order.</span> : items.map(item => <div className="admin-order-item" key={item.id}>
                    <div><strong>{item.product_name}</strong><span>Size: {item.size} · Colour: {item.color} · Qty: {item.quantity}</span></div>
                    <span>Rs. {Number(item.total_price).toLocaleString("en-PK")}<small>Rs. {Number(item.unit_price).toLocaleString("en-PK")} each</small></span>
                  </div>)}</div>
                  <div className="admin-order-totals"><span>Subtotal: Rs. {Number(order.subtotal).toLocaleString("en-PK")}</span><span>Delivery: Rs. {Number(order.delivery_fee).toLocaleString("en-PK")}</span><strong>Total: Rs. {Number(order.total_amount).toLocaleString("en-PK")}</strong></div>
                  <span>Payment: {order.payment_method || "COD"}</span>
                </div>
                <div className="admin-order-actions"><strong>Rs. {Number(order.total_amount).toLocaleString("en-PK")}</strong><button type="button" className="admin-order-action-button admin-delete-order" onClick={(event) => { event.preventDefault(); event.stopPropagation(); void deleteOrder(order); }}><Trash2 size={14}/> DELETE ORDER</button><a className="admin-whatsapp-action" href={`https://wa.me/${order.customer_phone.replace(/\D/g,"")}?text=${encodeURIComponent("Assalam-o-alaikum " + order.customer_name + ", BELLnBUY order " + order.order_number + " received. Total including Rs.200 delivery: Rs. " + Number(order.total_amount).toLocaleString("en-PK") + ". To confirm, please pay 50% advance: Rs. " + Math.ceil(Number(order.total_amount)/2).toLocaleString("en-PK") + ". Our team will share payment details here.")}`} target="_blank" rel="noreferrer">OPEN WHATSAPP</a><button className="admin-order-action-button" disabled={Boolean(order.whatsapp_confirmation_sent_at)} onClick={() => void markWhatsAppSent(order)}>{order.whatsapp_confirmation_sent_at ? "WHATSAPP SENT ✓" : "MARK WHATSAPP SENT"}</button><button className="admin-order-action-button" disabled={order.advance_payment_received || !order.whatsapp_confirmation_sent_at} onClick={() => void markAdvanceReceived(order)}>{order.advance_payment_received ? "ADVANCE RECEIVED ✓" : "MARK 50% ADVANCE RECEIVED"}</button><label>UPDATE STATUS<select aria-label={`Status for ${order.order_number}`} value={order.status} onChange={e => void changeOrderStatus(order,e.target.value)}>{["new","confirmed","processing","shipped","delivered","cancelled"].map(status => <option key={status} value={status} disabled={(status === "confirmed" || status === "delivered") && !order.advance_payment_received}>{status === "new" ? "NEW ORDER" : status === "processing" ? "PROCESSING" : status === "delivered" ? "DELIVERED" : status.toUpperCase()}</option>)}</select></label><button className="admin-order-action-button admin-close-order" disabled={Boolean(order.order_closed_at) || order.status !== "delivered" || !order.advance_payment_received} onClick={() => void closeOrder(order)}>{order.order_closed_at ? "ORDER CLOSED ✓" : "CLOSE ORDER"}</button></div>
              </article>;
            })}
          </div>
        </div>}
        {tab === "website" && <SiteContentEditor />}
        {tab === "notifications" && <div className="admin-review-list admin-drop-notifications"><div className="admin-section-heading"><div><span className="admin-section-eyebrow">CUSTOMER INTEREST</span><h2>Drop notification list</h2><p>{dropNotifications.length} customer sign-ups</p></div><button className="admin-secondary" onClick={() => void loadDashboard()}><RefreshCw size={15}/> REFRESH</button></div>{dropNotifications.length === 0 ? <p>No sign-ups yet.</p> : dropNotifications.map(item => <article className="admin-review-card" key={item.id}><div><strong>{item.contact}</strong><span>{item.contact_type === "email" ? "Email" : "WhatsApp"} · {new Date(item.created_at).toLocaleString()}</span></div><a href={item.contact_type === "email" ? "mailto:" + item.contact : "https://wa.me/" + item.contact.replace(/\D/g,"")} target="_blank" rel="noreferrer">{item.contact_type === "email" ? "EMAIL" : "WHATSAPP"}</a></article>)}</div>}
        {tab === "reviews" && <div className="admin-review-list"><h2>Customer reviews</h2>{reviews.length === 0 && <p>No reviews submitted yet.</p>}{reviews.map(review => <article className="admin-review-card" key={review.id}><div><strong>{review.customer_name} · {"★".repeat(review.rating)}</strong><span>{review.products?.name ?? "Product"}</span><p>{review.review_text}</p></div><span className={review.is_approved ? "review-approved" : "review-pending"}>{review.is_approved ? "Published" : "Pending"}</span><button onClick={() => void moderateReview(review.id,!review.is_approved)}>{review.is_approved ? "Hide" : "Approve"}</button></article>)}</div>}
      </section>
    </div>
  );
}
