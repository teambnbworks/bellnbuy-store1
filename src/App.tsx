import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  Bot,
  Layers,
  RefreshCw,
  ScanLine,
  Truck,
  ShieldCheck,
  Mail,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Heart,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import "./App.css";
import AdminDashboard from "./components/AdminDashboard";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { defaultSiteContent } from "./lib/siteContent";

type Product = {
  id: string;
  slug?: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  image: string;
  images?: string[];
  badge?: string;
  color: string;
  description: string;
  createdAt: string;
  sizes?: string[];
  colors?: string[];
  material?: string;
  stock?: number;
  isNewArrival?: boolean;
};

type CartItem = { product: Product; quantity: number; size: string; color: string };
type Route =
  | { page: "home" }
  | { page: "collections" }
  | { page: "product"; productId: string };

const products: Product[] = [
  {
    id: "demo-1",
    name: "Essential Oversized Tee",
    category: "Oversized Tees",
    price: 1349,
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200",
    badge: "BESTSELLER",
    color: "Black",
    description: "A clean everyday essential with a relaxed oversized silhouette. Designed for effortless styling and everyday comfort.",
    createdAt: "2026-12-04T10:00:00.000Z",
  },
  {
    id: "demo-2",
    name: "Signature Drop Shoulder",
    category: "Oversized Tees",
    price: 1499,
    image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200",
    badge: "NEW ARRIVAL",
    color: "White",
    description: "A relaxed drop-shoulder fit with a minimal look. An easy-to-wear piece made to become part of your daily rotation.",
    createdAt: "2026-12-06T10:00:00.000Z",
  },
  {
    id: "demo-3",
    name: "Minimal Everyday Tee",
    category: "Essentials",
    price: 1349,
    image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=1200",
    color: "Cream",
    description: "Minimal by design and versatile by nature. Pair it with your everyday favourites for a simple, considered look.",
    createdAt: "2026-12-05T10:00:00.000Z",
  },
  {
    id: "demo-4",
    name: "Urban Classic Tee",
    category: "Essentials",
    price: 1499,
    image: "https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?w=1200",
    badge: "POPULAR",
    color: "Black",
    description: "A timeless streetwear staple with a comfortable relaxed fit. Made for simple outfits and everyday movement.",
    createdAt: "2026-12-03T10:00:00.000Z",
  },
];

const categories = ["All", "Oversized Tees", "Essentials"];
const reveal = {
  hidden: { opacity: 0, y: 35 },
  visible: { opacity: 1, y: 0 },
};

function formatPrice(price: number) {
  return `Rs. ${price.toLocaleString("en-PK")}`;
}

function getRouteFromLocation(): Route {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/collections" || window.location.hash === "#/collections") return { page: "collections" };
  const pathMatch = path.match(/^\/product\/([a-z0-9-]+)$/);
  if (pathMatch) return { page: "product", productId: pathMatch[1] };
  const hashMatch = window.location.hash.match(/^#\/product\/([a-z0-9-]+)$/);
  if (hashMatch) return { page: "product", productId: hashMatch[1] };
  return { page: "home" };
}

function getSiteImageSlides(value: string): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 5);
  } catch {
    // Backward compatibility for existing single-image records.
  }
  return [value];
}

function SiteImageSlideshow({ value, alt, animation = "fade", priority = false }: { value: string; alt: string; animation?: string; priority?: boolean }) {
  const images = getSiteImageSlides(value);
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const activeIndexRef = useRef(0);
  useEffect(() => {
    activeIndexRef.current = 0;
    setActiveIndex(0);
    setPreviousIndex(null);
  }, [value]);
  useEffect(() => {
    if (images.length < 2) return;
    const nextImage = new window.Image();
    nextImage.decoding = "async";
    nextImage.src = images[(activeIndex + 1) % images.length];
  }, [activeIndex, value]);
  useEffect(() => {
    if (images.length < 2) return;
    let transitionTimer: number | undefined;
    const timer = window.setInterval(() => {
      const current = activeIndexRef.current;
      const next = (current + 1) % images.length;
      activeIndexRef.current = next;
      setPreviousIndex(current);
      setActiveIndex(next);
      if (transitionTimer !== undefined) window.clearTimeout(transitionTimer);
      transitionTimer = window.setTimeout(() => setPreviousIndex(null), 2200);
    }, 6200);
    return () => {
      window.clearInterval(timer);
      if (transitionTimer !== undefined) window.clearTimeout(transitionTimer);
    };
  }, [images.length]);
  if (!images.length) return null;
  const allowedAnimations = ["fade", "slide-left", "slide-right", "slide-up", "zoom-in", "zoom-out"];
  const effect = allowedAnimations.includes(animation) ? animation : "fade";
  return (
    <div className="site-image-slideshow">
      {previousIndex !== null && images[previousIndex] && (
        <img className={"site-image-transition outgoing " + effect} src={images[previousIndex]} alt="" aria-hidden="true" />
      )}
      <img key={images[activeIndex]} className={"site-image-transition incoming " + effect} src={images[activeIndex]} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"} />
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => getRouteFromLocation());
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [storeProducts, setStoreProducts] = useState<Product[]>(products);
  const [siteContent, setSiteContent] = useState<Record<string, string>>({});
  const siteText = (key: string) => siteContent[key] ?? defaultSiteContent[key] ?? "";
  const [adminOpen, setAdminOpen] = useState(() => window.location.pathname === "/admin" || window.location.hash === "#/admin");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [deliveryConfirmed, setDeliveryConfirmed] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"details" | "terms">("details");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState<{ orderNumber: string; total: number } | null>(null);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [checkoutForm, setCheckoutForm] = useState({ name: "", phone: "", email: "", address: "", city: "", note: "" });
  const [favorites, setFavorites] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; customer_name: string; rating: number; review_text: string; created_at: string }>>([]);
  const [reviewForm, setReviewForm] = useState({ orderNumber: "", phone: "", name: "", rating: 5, text: "" });
  const [reviewMessage, setReviewMessage] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState("");
  const [notifyType, setNotifyType] = useState<"email" | "whatsapp">("email");
  const [notifyContact, setNotifyContact] = useState("");
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyStatus, setNotifyStatus] = useState("");
  const [assistantMessages, setAssistantMessages] = useState<Array<{role:"bot"|"user";text:string}>>([{role:"bot",text:"Assalam-o-alaikum! I’m the BELLnBUY assistant. Ask about products, prices, sizes, COD or orders. / Products, prices, sizes aur orders ke bare mein pooch sakte hain."}]);

  const [introVisible, setIntroVisible] = useState(false);
  const [selectedSize, setSelectedSize] = useState("L");
  const [selectedColor, setSelectedColor] = useState("Black");
  const [selectedGalleryIndex, setSelectedGalleryIndex] = useState(0);
  const galleryTouchStart = useRef<number | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from("site_content").select("content_key,content_value").then(({ data, error }) => {
      if (!active || error || !data) return;
      setSiteContent(Object.fromEntries(data.map((row: { content_key: string; content_value: string }) => [row.content_key, row.content_value])));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const faviconUrl = siteContent.site_favicon;
    if (!faviconUrl) return;
    const cleanUrl = faviconUrl.split("?")[0].toLowerCase();
    const mimeType = cleanUrl.endsWith(".svg") ? "image/svg+xml"
      : cleanUrl.endsWith(".png") ? "image/png"
      : cleanUrl.endsWith(".webp") ? "image/webp"
      : cleanUrl.endsWith(".ico") ? "image/x-icon"
      : "image/jpeg";
    let faviconLinks = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    if (!faviconLinks.length) {
      const favicon = document.createElement("link");
      favicon.rel = "icon";
      document.head.appendChild(favicon);
      faviconLinks = [favicon];
    }
    faviconLinks.forEach(favicon => {
      favicon.href = faviconUrl;
      favicon.type = mimeType;
    });
  }, [siteContent.site_favicon]);

  useEffect(() => {
    const onLocationChange = () => {
      setAdminOpen(window.location.pathname === "/admin" || window.location.hash === "#/admin");
      setRoute(getRouteFromLocation());
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("popstate", onLocationChange);
    window.addEventListener("hashchange", onLocationChange);
    return () => {
      window.removeEventListener("popstate", onLocationChange);
      window.removeEventListener("hashchange", onLocationChange);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const loadProducts = async () => {
      const { data, error } = await client.from("products").select("*").eq("is_active", true).order("created_at", { ascending: false });
      if (!active || error || !data?.length) return;
      const mapped: Product[] = data.map((row: any) => ({
        id: String(row.id), slug: String(row.slug || ""), name: row.name, category: row.category || "Oversized Tees",
        price: Number(row.price), compareAtPrice: Number(row.compare_at_price) > Number(row.price) ? Number(row.compare_at_price) : undefined, image: Array.isArray(row.images) && row.images[0] ? row.images[0] : "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200",
        images: Array.isArray(row.images) && row.images.length ? row.images : undefined,
        badge: row.is_new_arrival ? "NEW ARRIVAL" : undefined,
        color: Array.isArray(row.colors) && row.colors[0] ? row.colors[0] : "Black",
        description: row.description || "", createdAt: row.created_at,
        sizes: Array.isArray(row.sizes) ? row.sizes : ["S","M","L","XL"],
        colors: Array.isArray(row.colors) ? row.colors : ["Black","White"],
        material: row.material || "Premium Cotton · 240 GSM", stock: Number(row.stock ?? 0),
        isNewArrival: Boolean(row.is_new_arrival),
      }));
      setStoreProducts(mapped);
    };
    void loadProducts();
    const onFocus = () => void loadProducts();
    window.addEventListener("focus", onFocus);
    return () => { active = false; window.removeEventListener("focus", onFocus); };
  }, []);

  useEffect(() => {
    let timer: number | undefined;
    try {
      const isAndroidAppLaunch = new URLSearchParams(window.location.search).get("app") === "1";
      if (isAndroidAppLaunch || !window.sessionStorage.getItem("bellnbuy-intro-played")) {
        setIntroVisible(true);
        window.sessionStorage.setItem("bellnbuy-intro-played", "yes");
        timer = window.setTimeout(() => setIntroVisible(false), 2600);
      }
    } catch {
      // The store remains usable if browser storage is unavailable.
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    // Keep the native pointer visible above modal/admin layers. The decorative
    // cursor glow is intentionally disabled while either overlay is open.
    if (adminOpen || checkoutOpen) {
      document.body.classList.remove("has-cursor-glow");
      return;
    }
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const cursor = cursorRef.current;
    if (!cursor) return;
    document.body.classList.add("has-cursor-glow");

    let lastBubbleAt = 0;
    let bubbleIndex = 0;
    const move = (event: MouseEvent) => {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
      const target = event.target as HTMLElement | null;
      cursor.classList.toggle(
        "is-hovering",
        Boolean(target?.closest("a, button, input, textarea, select, [role='button']"))
      );
      const now = performance.now();
      if (now - lastBubbleAt > 140) {
        lastBubbleAt = now;
        const bubble = document.createElement("span");
        bubble.className = "cursor-bubble";
        bubble.style.left = event.clientX + "px";
        bubble.style.top = event.clientY + "px";
        const direction = bubbleIndex % 2 === 0 ? -1 : 1;
        bubble.style.setProperty("--bubble-x", (direction * (5 + (bubbleIndex % 4) * 3)) + "px");
        bubble.style.setProperty("--bubble-y", (-12 - (bubbleIndex % 3) * 4) + "px");
        document.body.appendChild(bubble);
        window.setTimeout(() => bubble.remove(), 680);
        bubbleIndex += 1;
      }
    };
    const hide = () => cursor.classList.add("is-hidden");
    const show = () => cursor.classList.remove("is-hidden");

    window.addEventListener("mousemove", move);
    document.addEventListener("mouseleave", hide);
    document.addEventListener("mouseenter", show);
    return () => {
      window.removeEventListener("mousemove", move);
      document.removeEventListener("mouseleave", hide);
      document.removeEventListener("mouseenter", show);
      document.querySelectorAll(".cursor-bubble").forEach(bubble => bubble.remove());
      document.body.classList.remove("has-cursor-glow");
    };
  }, [adminOpen, checkoutOpen]);

  // Use native browser scrolling for responsive, device-appropriate input.

  const sortedProducts = useMemo(
    () => [...storeProducts].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [storeProducts]
  );
  const newArrivals = sortedProducts.filter((product) => product.isNewArrival).slice(0, 4);
  const newArrivalIds = new Set(newArrivals.map((product) => product.id));
  const collectionProducts = sortedProducts.filter((product) => !newArrivalIds.has(product.id));

  const filteredCollectionProducts = useMemo(
    () => collectionProducts.filter((product) => {
      const categoryMatch = activeCategory === "All" || product.category === activeCategory;
      const searchMatch = product.name.toLowerCase().includes(search.trim().toLowerCase());
      return categoryMatch && searchMatch;
    }),
    [activeCategory, search, collectionProducts]
  );

  const filteredProducts = useMemo(
    () =>
      sortedProducts.filter((product) => {
        const categoryMatch =
          activeCategory === "All" || product.category === activeCategory;
        const searchMatch = product.name.toLowerCase().includes(search.trim().toLowerCase());
        return categoryMatch && searchMatch;
      }),
    [activeCategory, search, sortedProducts]
  );

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0
  );
  const selectedProduct =
    route.page === "product"
      ? storeProducts.find((product) => product.id === route.productId || product.slug === route.productId)
      : undefined;
  const relatedProducts = selectedProduct
    ? sortedProducts.filter((product) => product.id !== selectedProduct.id)
    : [];

  useEffect(() => {
    const homeTitle = "BELLnBUY Official Store | Oversized T-Shirts Pakistan";
    const homeDescription = "BELLnBUY is the official Pakistan streetwear store for premium oversized and drop-shoulder T-shirts. Explore minimal everyday streetwear and latest arrivals.";
    const title = selectedProduct
      ? `${selectedProduct.name} | BELLnBUY Official Store`
      : route.page === "collections"
        ? "Shop Oversized T-Shirts | BELLnBUY Pakistan"
        : homeTitle;
    const description = selectedProduct
      ? (selectedProduct.description || `Shop ${selectedProduct.name} at the official BELLnBUY Pakistan store.`).slice(0, 155)
      : route.page === "collections"
        ? "Explore the BELLnBUY collection of premium oversized and drop-shoulder T-shirts in Pakistan."
        : homeDescription;
    document.title = title;
    const setMeta = (selector: string, attribute: string, value: string, create: () => HTMLElement) => {
      let element = document.head.querySelector<HTMLElement>(selector);
      if (!element) {
        element = create();
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "content", description, () => {
      const element = document.createElement("meta");
      element.name = "description";
      return element;
    });
    setMeta('meta[property="og:title"]', "content", title, () => {
      const element = document.createElement("meta");
      element.setAttribute("property", "og:title");
      return element;
    });
    setMeta('meta[property="og:description"]', "content", description, () => {
      const element = document.createElement("meta");
      element.setAttribute("property", "og:description");
      return element;
    });
    const canonicalUrl = `https://bellnbuy.site.je${window.location.pathname}`;
    setMeta('link[rel="canonical"]', "href", canonicalUrl, () => {
      const element = document.createElement("link");
      element.rel = "canonical";
      return element;
    });
    setMeta('meta[property="og:url"]', "content", canonicalUrl, () => {
      const element = document.createElement("meta");
      element.setAttribute("property", "og:url");
      return element;
    });
    let schema = document.getElementById("dynamic-seo-schema") as HTMLScriptElement | null;
    if (!schema) {
      schema = document.createElement("script");
      schema.id = "dynamic-seo-schema";
      schema.type = "application/ld+json";
      document.head.appendChild(schema);
    }
    schema.textContent = selectedProduct ? JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: selectedProduct.name,
      description: selectedProduct.description,
      image: selectedProduct.images?.length ? selectedProduct.images : [selectedProduct.image],
      brand: { "@type": "Brand", name: "BELLnBUY" },
      offers: {
        "@type": "Offer",
        priceCurrency: "PKR",
        price: selectedProduct.price,
        availability: (selectedProduct.stock ?? 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url: canonicalUrl
      }
    }) : JSON.stringify({
      "@context": "https://schema.org",
      "@type": route.page === "collections" ? "CollectionPage" : "WebPage",
      name: title,
      description,
      url: canonicalUrl,
      isPartOf: { "@type": "WebSite", name: "BELLnBUY", url: "https://bellnbuy.site.je/" }
    });
  }, [route, selectedProduct]);

  function navigate(path: string) {
    const target = path === "/home" ? "/" : path;
    if (window.location.pathname !== target || window.location.hash) {
      window.history.pushState({}, "", target);
    }
    setAdminOpen(false);
    setRoute(getRouteFromLocation());
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openProduct(product: Product) {
    setSelectedGalleryIndex(0);
    setSelectedSize("L");
    setSelectedColor(product.colors?.[0] ?? product.color);
    navigate(`/product/${product.slug || product.id}`);
  }

  function addToCart(
    product: Product,
    size: string = "L",
    color: string = product.color
  ) {
    setCart((current) => {
      const existing = current.find(
        (item) =>
          item.product.id === product.id &&
          item.size === size &&
          item.color === color
      );
      if (existing) {
        return current.map((item) =>
          item.product.id === product.id &&
          item.size === size &&
          item.color === color
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...current, { product, quantity: 1, size, color }];
    });
    setCartOpen(true);
  }

  function updateQuantity(
    id: string,
    size: string,
    color: string,
    change: number
  ) {
    setCart((current) =>
      current
        .map((item) =>
          item.product.id === id &&
          item.size === size &&
          item.color === color
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function toggleFavorite(id: string) {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  async function placeOrder() {
    setCheckoutError("");
    if (!supabase || !isSupabaseConfigured) { setCheckoutError("Store database connection is not configured yet."); return; }
    if (!deliveryConfirmed || !termsAccepted) { setCheckoutError("Please accept the delivery charge and Terms & Conditions."); return; }
    if (!cart.length) { setCheckoutError("Your cart is empty."); return; }
    setCheckoutBusy(true);
    try {
      const { data, error } = await supabase.rpc("place_cod_order_v2", {
        p_customer_name: checkoutForm.name.trim(), p_phone: checkoutForm.phone.trim(),
        p_shipping_address: checkoutForm.address.trim(),
        p_items: cart.map((item) => ({ product_id: item.product.id, quantity: item.quantity, size: item.size, color: item.color })),
        p_email: checkoutForm.email.trim() || null, p_city: checkoutForm.city.trim(),
        p_province: "", p_postal_code: null,
        p_customer_note: checkoutForm.note.trim() || null, p_terms_accepted: true,
      });
      if (error) throw error;
      const order = Array.isArray(data) ? data[0] : data;
      if (!order?.order_number) throw new Error("Order request could not be saved. Please try again.");
      setOrderConfirmation({ orderNumber: order.order_number, total: Number(order.total_pkr) });
      setNotificationMessage("Your request is saved. Our team will contact you on WhatsApp for the 50% advance payment confirmation.");
      setCart([]); setCheckoutOpen(false); setCartOpen(false); setCheckoutStep("details"); setTermsAccepted(false); setDeliveryConfirmed(false);
      const notification = await supabase.functions.invoke("order-notification", { body: { order_number: order.order_number, phone: checkoutForm.phone.trim() } });
      if (notification.error) setNotificationMessage("Order request saved. Our team will contact you on WhatsApp; store email notification needs its provider setup.");
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Unable to place your order. Please try again.");
    } finally { setCheckoutBusy(false); }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setReviewMessage("");
    if (!supabase || !selectedProduct) { setReviewMessage("Review service is unavailable."); return; }
    const { error } = await supabase.rpc("submit_order_review", {
      p_order_number: reviewForm.orderNumber.trim(), p_phone: reviewForm.phone.trim(),
      p_product_id: selectedProduct.id, p_customer_name: reviewForm.name.trim(),
      p_rating: reviewForm.rating, p_review_text: reviewForm.text.trim(),
    });
    if (error) setReviewMessage(error.message);
    else { setReviewMessage("Thank you. Your verified review has been submitted for approval."); setReviewForm({ orderNumber: "", phone: "", name: "", rating: 5, text: "" }); }
  }

  useEffect(() => {
    if (!supabase || !selectedProduct) { setReviews([]); return; }
    let active = true;
    supabase.from("reviews").select("id,customer_name,rating,review_text,created_at").eq("product_id", selectedProduct.id).eq("is_approved", true).order("created_at", { ascending: false }).then(({ data }) => { if (active) setReviews(data ?? []); });
    return () => { active = false; };
  }, [selectedProduct?.id]);

  function answerAssistant(question: string) {
    const q = question.toLowerCase();
    if (/price|cost|rate|kitne|qeemat/.test(q)) return "Current prices Shop section mein listed hain. / Please check the Shop section for current prices.";
    if (/size|sizing|fit/.test(q)) return "Available sizes product page par show hotay hain. Fit relaxed oversized hai. / Available sizes are shown on each product page; the fit is relaxed oversized.";
    if (/delivery|shipping|deliver|charges/.test(q)) return "Delivery charges Rs.200 hain. Apne area ki availability aur timing WhatsApp par confirm karein. / Delivery charges are Rs.200; please confirm area availability and timing on WhatsApp.";
    if (/cod|cash on delivery|payment|pay/.test(q)) return "Cash on Delivery available hai. Website checkout se order place karein. / Cash on Delivery is available through website checkout.";
    if (/order|track|confirmation|cancel/.test(q)) return "Order place karne ke baad team confirmation ke liye contact karti hai. Existing order ke liye WhatsApp par order number bhejein. / Our team contacts you after an order; send your order number on WhatsApp for help.";
    if (/return|exchange|refund/.test(q)) return "Return ya exchange ke liye WhatsApp par team se rabta karein. / Please contact our team on WhatsApp for return or exchange queries.";
    if (/product|collection|available|stock|tee|shirt/.test(q)) return "Collections section mein tamam active products dekhein. Kisi product par click karke photos, price aur sizes check karein. / Browse active products in Collections.";
    if (/hello|hi|salam|assalam|hey/.test(q)) return "Wa-alaikum-assalam! Aapko kis cheez mein help chahiye? / How can I help today?";
    return "Main products, prices, sizes, COD, Rs.200 delivery aur order guidance mein help kar sakta hoon. / I can help with products, prices, sizes, COD, delivery and orders. For other questions, use WhatsApp Help.";
  }
  function sendAssistantMessage() {
    const question = assistantInput.trim();
    if (!question) return;
    setAssistantMessages(current => [...current, {role:"user",text:question}, {role:"bot",text:answerAssistant(question)}]);
    setAssistantInput("");
  }

  async function submitDropNotification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotifyStatus("");
    const contact = notifyType === "email"
      ? notifyContact.trim().toLowerCase()
      : notifyContact.trim().replace(/[()\s-]/g, "");
    const valid = notifyType === "email"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
      : /^\+?\d{9,18}$/.test(contact);
    if (!valid) {
      setNotifyStatus(notifyType === "email" ? "Please enter a valid email address." : "Please enter a valid WhatsApp number with country code.");
      return;
    }
    if (!supabase) {
      setNotifyStatus("Notifications are temporarily unavailable. Please contact us on WhatsApp.");
      return;
    }
    setNotifyBusy(true);
    const { error } = await supabase.from("drop_notifications").insert({ contact, contact_type: notifyType });
    if (error?.code === "23505") {
      setNotifyStatus("You're already on the BELLnBUY drop list.");
    } else if (error) {
      setNotifyStatus("We couldn't save your details. Please try again or use WhatsApp.");
    } else {
      setNotifyContact("");
      setNotifyStatus("You're on the list. We'll keep you updated about the next drop.");
    }
    setNotifyBusy(false);
  }

  function renderProductCard(product: Product, index: number) {
    const favorite = favorites.includes(product.id);
    const productUrl = `/product/${product.slug || product.id}`;
    const openProductLink = (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      openProduct(product);
    };
    return (
      <motion.article
        className="product-card"
        key={product.id}
        variants={reveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        transition={{ delay: (index % 4) * 0.07, duration: 0.55 }}
      >
        <div className="product-image">
          <a className="product-image-link" href={productUrl} onClick={openProductLink} aria-label={`View ${product.name}`}>
            <img className="product-image-primary" src={product.image} alt={product.name} loading="lazy" />
            {product.images?.[1] && product.images[1] !== product.image && <img className="product-image-hover" src={product.images[1]} alt={product.name + " alternate view"} loading="lazy" />}
            {product.badge && <span className="product-badge">{product.badge}</span>}
          </a>
          <button
            type="button"
            className={`favorite-button ${favorite ? "active" : ""}`}
            onClick={() => toggleFavorite(product.id)}
            aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
          >
            <Heart size={18} fill={favorite ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className="quick-add"
            onClick={() => addToCart(product)}
          >
            QUICK ADD <Plus size={16} />
          </button>
        </div>
        <div className="product-information">
          <div>
            <h3><a href={productUrl} onClick={openProductLink}>{product.name}</a></h3>
            <p>{product.color} / PREMIUM COTTON</p>
            <div className="product-color-swatches" aria-label={"Available colours: " + (product.colors ?? [product.color]).join(", ")}>
              {(product.colors?.length ? product.colors : [product.color]).slice(0, 5).map((color) => (
                <span key={color} title={color} style={{ backgroundColor: ({black:"#171717",white:"#ffffff",butter:"#ead7a0",cream:"#e9e2d2",beige:"#d9c8ad",grey:"#929292",gray:"#929292",navy:"#1d2a44"} as Record<string,string>)[color.toLowerCase()] ?? "#b7b7a8" }} />
              ))}
            </div>
          </div>
          <div className="product-price-display"><strong>{formatPrice(product.price)}</strong>{product.compareAtPrice && <del>{formatPrice(product.compareAtPrice)}</del>}</div>
        </div>
      </motion.article>
    );
  }

  function renderHeader() {
    return (
      <>
        <div className="announcement">
          {siteText("announcement").split("·").map((item, index) => <span key={index}>{index > 0 && <span className="announcement-dot">✳</span>}{item.trim()}</span>)}
        </div>
        <header className="navbar">
          <button
            type="button"
            className="icon-button mobile-menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
          <nav className="desktop-nav" aria-label="Main navigation">
            <a href="#shop">{siteText("nav_shop")}</a>
            <a href="#new-arrivals">{siteText("nav_arrivals")}</a>
            <a href="#about">{siteText("nav_story")}</a>
            <a href="/collections" onClick={() => navigate("/collections")}>{siteText("nav_collections")}</a>
          </nav>
          <a
            href="/"
            className="brand-logo"
            onClick={(event) => {
              event.preventDefault();
              if (route.page !== "home" || window.location.pathname !== "/") navigate("/home");
              else window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            BELL<span>n</span>BUY
            <small>MINIMAL STREETWEAR</small>
          </a>
          <div className="nav-actions">
            <button
              type="button"
              className="icon-button"
              onClick={() => setSearchOpen((open) => !open)}
              aria-label="Search"
            >
              <Search />
            </button>
            <button
              type="button"
              className="cart-button"
              onClick={() => setCartOpen(true)}
              aria-label="Shopping cart"
            >
              <ShoppingBag />
              <span className="cart-count">{cartCount}</span>
            </button>
          </div>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                className="mobile-nav"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <a href="#shop" onClick={() => setMenuOpen(false)}>{siteText("nav_shop")}</a>
                <a href="#new-arrivals" onClick={() => setMenuOpen(false)}>{siteText("nav_arrivals")}</a>
                <a href="#about" onClick={() => setMenuOpen(false)}>{siteText("nav_story")}</a>
                <a
                  href="/collections"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/collections");
                  }}
                >
                  {siteText("nav_collections")}
                </a>
                <a href="#contact" onClick={() => setMenuOpen(false)}>{siteText("nav_contact")}</a>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              className="search-panel"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <Search size={20} />
              <input
                autoFocus
                placeholder="Search the collection..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearch("");
                }}
                aria-label="Clear search"
              >
                <X size={20} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  function renderFooter() {
    return (
      <footer className="footer">
        <section className="trust-strip" aria-label="BELLnBUY shopping benefits">
          <div><ShieldCheck size={23} /><span>SECURE COD</span><small>AVAILABLE NATIONWIDE</small></div>
          <div><RefreshCw size={23} /><span>EASY EXCHANGE</span><small>CONTACT FOR SUPPORT</small></div>
          <div><Layers size={23} /><span>240 GSM COTTON</span><small>HEAVYWEIGHT COMFORT</small></div>
          <div><Truck size={23} /><span>FAST DELIVERY</span><small>ACROSS PAKISTAN</small></div>
        </section>
        <div className="footer-main">
          <div className="footer-brand">
            <a href="#home" className="brand-logo footer-logo">
              BELL<span>n</span>BUY
              <small>MINIMAL STREETWEAR</small>
            </a>
            <p>{siteText("footer_tagline")}</p>
            <a
              href="https://www.instagram.com/bellnbuystore/"
              target="_blank"
              rel="noreferrer"
              className="social-link"
            >
              <ArrowUpRight size={19} /> INSTAGRAM
            </a>
            <a
              href="https://www.tiktok.com/@bellnbuystore"
              target="_blank"
              rel="noreferrer"
              className="social-link"
            >
              <ArrowUpRight size={19} /> TIKTOK
            </a>
          </div>
          <div className="footer-column">
            <h4>{siteText("footer_explore_title")}</h4>
            <a href="#shop">Shop all</a>
            <a href="#new-arrivals">New arrivals</a>
            <a href="#about">Our story</a>
            <a href="/collections" onClick={() => navigate("/collections")}>Collections</a>
          </div>
          <div className="footer-column">
            <h4>{siteText("footer_information_title")}</h4>
            <a href="#contact">Contact</a>
            <a href="#contact">Shipping information</a>
            <a href="https://wa.me/923452758681?text=Please%20share%20the%20BELLnBUY%20size%20guide." target="_blank" rel="noreferrer">Size Guide</a>
            <a href="https://wa.me/923452758681?text=Please%20share%20the%20BELLnBUY%20return%20and%20exchange%20policy." target="_blank" rel="noreferrer">Return &amp; Exchange Policy</a>
            <a href="https://wa.me/923452758681?text=I%20want%20to%20track%20my%20BELLnBUY%20order.%20I%20will%20share%20my%20order%20number." target="_blank" rel="noreferrer">Track Your Order</a>
            <a href="#contact">Privacy policy</a>
          </div>
          <div className="footer-column">
            <h4>{siteText("footer_contact_title")}</h4>
            <a href="mailto:teambnbworks@gmail.com">{siteText("footer_email_label")}</a>
            <span>{siteText("footer_country_line").replace(/\s*[·|—-]?\s*countrywide delivery/ig, "").trim() || "Pakistan"}</span>
            <span>{siteText("footer_delivery_line")}</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>{siteText("footer_copyright")}</span>
          <span>{siteText("footer_bottom")}</span>
          <a href="#home">BACK TO TOP ↑</a>
        </div>
      </footer>
    );
  }

  function renderHomePage() {
    return (
      <main>
        <section className="hero" id="home">
          <div className="hero-glow hero-glow-one" />
          <div className="hero-glow hero-glow-two" />
          <div className="hero-content">
            <motion.div
              className="hero-copy"
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.14 } } }}
            >
              <motion.div variants={reveal} className="eyebrow">
                <span className="eyebrow-line" />
                {siteText("hero_eyebrow")}
              </motion.div>
              <motion.h1 variants={reveal} style={{ whiteSpace: "pre-line" }}>
                {siteText("hero_title")}
              </motion.h1>
              <motion.p variants={reveal}>
                {siteText("hero_description")}
              </motion.p>
              <motion.div variants={reveal} className="hero-buttons">
                <a
                  href="/collections"
                  className="primary-button"
                  onClick={() => navigate("/collections")}
                >
                  {siteText("hero_primary_button")} <ArrowUpRight size={17} />
                </a>
                <a href="#about" className="text-button">
                  {siteText("hero_secondary_button")} <ArrowRight size={16} />
                </a>
              </motion.div>
              <motion.div variants={reveal} className="hero-bottom-note">
                <span>01 / 04</span>
                <span>EST. FOR EVERYDAY</span>
              </motion.div>
            </motion.div>
            <motion.div
              className="hero-visual"
              initial={{ opacity: 0, scale: 0.92, x: 30 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              transition={{ duration: 1, ease: "easeOut" }}
            >
              <button type="button" className="hero-image-frame shoppable-image" onClick={() => { const target = storeProducts.find(item => item.id === siteText("hero_image_product_id")); if (target) openProduct(target); else navigate("/collections"); }} aria-label="Open selected hero product">
                <SiteImageSlideshow value={siteText("hero_image")} alt="Minimal streetwear collection" animation={siteText("hero_image_animation")} priority />
                <div className="image-overlay" />
                <div className="image-caption">
                  <span>{siteText("hero_image_caption")}</span>
                  <ArrowUpRight size={19} />
                </div>
              </button>
              <div className="floating-label">
                <span>{siteText("hero_floating_top")}</span>
                <strong>{siteText("hero_floating_title")}</strong>
                <span>{siteText("hero_floating_bottom")}</span>
              </div>
              <div className="hero-orbit">BELLnBUY · BELLnBUY ·</div>
            </motion.div>
          </div>
          <a href="#new-arrivals" className="scroll-indicator">
            SCROLL TO EXPLORE <ArrowDown size={15} />
          </a>
          <div className="hero-number">B / 001</div>
        </section>

        <section className="brand-strip">
          {siteText("brand_strip").split("·").map((item, index) => <span key={item + index}>{index > 0 && <span>✳</span>}{item.trim()}</span>)}
        </section>

        <section className="collection-section section-pad" id="new-arrivals">
          <motion.div
            className="section-heading"
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <div>
              <span className="eyebrow">{siteText("arrivals_eyebrow")}</span>
              <h2>{siteText("arrivals_title")}</h2>
            </div>
            <a
              href="/collections"
              className="view-all"
              onClick={() => navigate("/collections")}
            >
              {siteText("arrivals_button")} <ArrowUpRight size={17} />
            </a>
          </motion.div>
          <div className="product-grid">
            {newArrivals.map((product, index) => renderProductCard(product, index))}
          </div>
        </section>

        <section className="manifesto" id="about">
          <div className="manifesto-decoration">B</div>
          <div className="manifesto-content">
            <span className="eyebrow">{siteText("manifesto_eyebrow")}</span>
            <h2 className="editable-multiline-heading" style={{ whiteSpace: "pre-line" }}>{siteText("manifesto_title")}</h2>
            <p>
              {siteText("manifesto_description")}
            </p>
            <a href="#contact" className="light-button">
              {siteText("manifesto_button")} <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="manifesto-highlights">
            <div><Layers size={27} /><span>240 GSM</span><small>HEAVYWEIGHT COTTON</small></div>
            <div><ScanLine size={27} /><span>DROP SHOULDER</span><small>OVERSIZED FIT</small></div>
            <div><ShieldCheck size={27} /><span>PREMIUM PRINT</span><small>PUFF / SCREEN DETAIL</small></div>
          </div>
          <div className="manifesto-side">
            <span>01</span><span>DESIGN WITH PURPOSE.</span>
          </div>
        </section>

        <section className="brand-seo-section" aria-labelledby="brand-seo-heading">
          <div className="brand-seo-content">
            <span className="eyebrow">THE OFFICIAL BELLnBUY STORE</span>
            <h2 id="brand-seo-heading">BELLnBUY — Premium Oversized T-Shirts in Pakistan</h2>
            <p>
              BELLnBUY is a Pakistani streetwear label focused on minimal style,
              premium oversized T-shirts and relaxed drop-shoulder fits. Explore
              the latest arrivals and everyday streetwear essentials directly
              from the official BELLnBUY online store.
            </p>
            <a href="/collections" className="text-button" onClick={() => navigate("/collections")}>
              EXPLORE THE COLLECTION <ArrowUpRight size={16} />
            </a>
          </div>
        </section>

        <section className="shop-section section-pad" id="shop">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{siteText("shop_eyebrow")}</span>
              <h2>{siteText("shop_title")}</h2>
            </div>
            <span className="collection-count">
              {filteredCollectionProducts.length.toString().padStart(2, "0")} PRODUCTS
            </span>
          </div>
          <div className="filter-bar">
            <div className="category-filters">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={activeCategory === category ? "selected" : ""}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <span className="filter-label">COLLECTION <ChevronDown size={15} /></span>
          </div>
          <div className="product-grid">
            {filteredCollectionProducts.map((product, index) => renderProductCard(product, index))}
          </div>
          {filteredCollectionProducts.length === 0 && (
            <div className="empty-search">More designs are coming soon. Explore our latest arrivals above.</div>
          )}
        </section>

        <section className="quality-section">
          <button type="button" className="quality-image shoppable-image" onClick={() => { const target = storeProducts.find(item => item.id === siteText("quality_image_product_id")); if (target) openProduct(target); else navigate("/collections"); }} aria-label="Open selected quality section product">
            <SiteImageSlideshow value={siteText("quality_image")} alt="Premium fashion essentials" animation={siteText("quality_image_animation")} />
            <span className="shoppable-image-hint">EXPLORE THE LOOK <ArrowUpRight size={16}/></span>
          </button>
          <div className="quality-copy">
            <span className="eyebrow">{siteText("quality_eyebrow")}</span>
            <h2>{siteText("quality_title")}</h2>
            <p>
              {siteText("quality_description")}
            </p>
            <div className="quality-points">
              <span><Check size={17} /> {siteText("quality_point_1")}</span>
              <span><Check size={17} /> {siteText("quality_point_2")}</span>
              <span><Check size={17} /> {siteText("quality_point_3")}</span>
            </div>
            <a
              href="/collections"
              className="primary-button"
              onClick={() => navigate("/collections")}
            >
              {siteText("quality_button")} <ArrowUpRight size={17} />
            </a>
          </div>
        </section>

        <section className="editorial-feature">
          <button type="button" className="editorial-feature-image" onClick={() => { const target = storeProducts.find(item => item.id === siteText("editorial_product_id")); if (target) openProduct(target); else navigate("/collections"); }} aria-label="Explore featured product">
            <SiteImageSlideshow value={siteText("editorial_image")} alt="BELLnBUY editorial collection" animation={siteText("editorial_image_animation")} />
            <span className="editorial-image-hint">EXPLORE THE LOOK <ArrowUpRight size={17}/></span>
          </button>
          <div className="editorial-feature-copy">
            <span className="eyebrow">{siteText("editorial_eyebrow")}</span>
            <h2>{siteText("editorial_title")}</h2>
            <p>{siteText("editorial_description")}</p>
            <button type="button" className="primary-button" onClick={() => { const target = storeProducts.find(item => item.id === siteText("editorial_product_id")); if (target) openProduct(target); else navigate("/collections"); }}>
              {siteText("editorial_button")} <ArrowUpRight size={17}/>
            </button>
          </div>
        </section>

        <section className="newsletter section-pad" id="contact">
          <span className="eyebrow">{siteText("newsletter_eyebrow")}</span>
          <h2>{siteText("newsletter_title")}</h2>
          <p>{siteText("newsletter_description")}</p>
          <form className="drop-notify-form" onSubmit={submitDropNotification}>
            <div className="drop-notify-type" role="group" aria-label="Choose contact method">
              <button type="button" className={notifyType === "email" ? "active" : ""} onClick={() => { setNotifyType("email"); setNotifyStatus(""); }}><Mail size={15}/> EMAIL</button>
              <button type="button" className={notifyType === "whatsapp" ? "active" : ""} onClick={() => { setNotifyType("whatsapp"); setNotifyStatus(""); }}><MessageCircle size={15}/> WHATSAPP</button>
            </div>
            <div className="drop-notify-input-row">
              <input
                type={notifyType === "email" ? "email" : "tel"}
                required
                maxLength={254}
                value={notifyContact}
                onChange={event => setNotifyContact(event.target.value)}
                placeholder={notifyType === "email" ? "Enter your email address" : "WhatsApp number with country code"}
                aria-label={notifyType === "email" ? "Email address" : "WhatsApp number"}
              />
              <button type="submit" className="primary-button" disabled={notifyBusy || !notifyContact.trim()}>
                {notifyBusy ? "SAVING…" : "NOTIFY ME"} <ArrowUpRight size={17}/>
              </button>
            </div>
            {notifyStatus && <p className="drop-notify-status" role="status">{notifyStatus}</p>}
            <small className="drop-notify-privacy">We'll only use your contact to share BELLnBUY drop updates.</small>
          </form>
          <div className="newsletter-social-links">
            <a
              href="https://www.tiktok.com/@bellnbuystore"
              target="_blank"
              rel="noreferrer"
              className="primary-button"
            >
              FOLLOW ON TIKTOK <ArrowUpRight size={17} />
            </a>
            <a
              href="https://www.instagram.com/bellnbuystore/"
              target="_blank"
              rel="noreferrer"
              className="primary-button"
            >
              FOLLOW ON INSTAGRAM <ArrowUpRight size={17} />
            </a>
          </div>
          <p className="cod-note">{siteText("newsletter_note")}</p>
        </section>
      </main>
    );
  }

  function renderCollectionsPage() {
    return (
      <main className="collections-page">
        <div className="collections-header">
          <span className="eyebrow">{siteText("collections_eyebrow")}</span>
          <h1>{siteText("collections_title")}</h1>
          <p>{siteText("collections_description")}</p>
          <div className="collections-meta">
            <span>{filteredProducts.length.toString().padStart(2, "0")} PRODUCTS</span>
            <span>PREMIUM STREETWEAR · PAKISTAN</span>
          </div>
        </div>
        <div className="filter-bar">
          <div className="category-filters">
            {categories.map((category) => (
              <button
                type="button"
                key={category}
                className={activeCategory === category ? "selected" : ""}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <span className="filter-label">LATEST FIRST <ChevronDown size={15} /></span>
        </div>
        <div className="collections-grid">
          {filteredProducts.map((product, index) => (
            <div className="collection-product" key={product.id}>
              {renderProductCard(product, index)}
            </div>
          ))}
        </div>
        {filteredProducts.length === 0 && (
          <div className="empty-search">No products found. Try another search.</div>
        )}
        <div className="collections-bottom-note">
          <span>{siteText("collections_bottom_left")}</span>
          <span>{siteText("collections_bottom_right")}</span>
        </div>
      </main>
    );
  }

  function renderProductPage(product: Product) {
    return (
      <main className="product-detail-page">
        <div className="product-detail-breadcrumb">
          <button type="button" onClick={() => navigate("/home")}>
            <ArrowLeft size={15} /> BACK TO HOME
          </button>
          <span>/</span>
          <button type="button" onClick={() => navigate("/collections")}>COLLECTIONS</button>
          <span>/</span>
          <span>{product.name.toUpperCase()}</span>
        </div>

        <section className="product-detail-layout">
          <div className="product-detail-gallery">
            <div className="product-detail-image product-carousel-frame"
              onTouchStart={event => { galleryTouchStart.current = event.changedTouches[0]?.clientX ?? null; }}
              onTouchEnd={event => {
                const start = galleryTouchStart.current;
                const end = event.changedTouches[0]?.clientX;
                if (start === null || end === undefined || (product.images?.length ?? 0) < 2) return;
                const delta = end - start;
                if (Math.abs(delta) > 40) setSelectedGalleryIndex(index => delta < 0
                  ? (index + 1) % (product.images?.length ?? 1)
                  : (index - 1 + (product.images?.length ?? 1)) % (product.images?.length ?? 1));
                galleryTouchStart.current = null;
              }}>
              <AnimatePresence mode="sync" initial={false}><motion.img key={selectedGalleryIndex} src={(product.images?.[selectedGalleryIndex] ?? product.image)} alt={product.name + " image " + (selectedGalleryIndex + 1)} loading="eager" decoding="async" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.2,ease:"easeOut"}} /></AnimatePresence>
              {product.badge && <span className="product-badge">{product.badge}</span>}
              {(product.images?.length ?? 0) > 1 && <>
                <button type="button" className="product-carousel-arrow previous" aria-label="Previous image" onClick={() => setSelectedGalleryIndex(index => (index - 1 + (product.images?.length ?? 1)) % (product.images?.length ?? 1))}>‹</button>
                <button type="button" className="product-carousel-arrow next" aria-label="Next image" onClick={() => setSelectedGalleryIndex(index => (index + 1) % (product.images?.length ?? 1))}>›</button>
              </>}
            </div>
            {(product.images?.length ?? 0) > 1 && <div className="product-carousel-thumbnails">
              {product.images!.map((url, index) => <button type="button" key={url} className={selectedGalleryIndex === index ? "active" : ""} onClick={() => setSelectedGalleryIndex(index)} aria-label={`Show image ${index + 1}`}><img src={url} alt="" loading="lazy" decoding="async" /></button>)}
            </div>}
            <div className="product-gallery-caption">
              <span>BELLnBUY / EVERYDAY ESSENTIALS</span>
              <span>{String(selectedGalleryIndex + 1).padStart(2, "0")} / {String(product.images?.length ?? 1).padStart(2, "0")}</span>
            </div>
          </div>

          <div className="product-detail-info">
            <span className="eyebrow">{product.category.toUpperCase()}</span>
            <h1>{product.name}</h1>
            <div className="product-detail-price-group"><strong className="product-detail-price">{formatPrice(product.price)}</strong>{product.compareAtPrice && <del>{formatPrice(product.compareAtPrice)}</del>}</div>
            <p className="product-detail-description">{product.description}</p>
            <div className="product-detail-meta">
              <span><Check size={16} /> PREMIUM COTTON</span>
              <span><Check size={16} /> RELAXED OVERSIZED FIT</span>
              <span><Check size={16} /> CASH ON DELIVERY</span>
            </div>

            <div className="product-options">
              <div className="option-group">
                <div className="option-heading"><span>SELECT SIZE</span><span>SIZE GUIDE</span></div>
                <div className="option-values">
                  {(product.sizes ?? ["S", "M", "L", "XL"]).map((size) => (
                    <button
                      type="button"
                      key={size}
                      className={`option-button ${selectedSize === size ? "selected" : ""}`}
                      onClick={() => setSelectedSize(size)}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
              <div className="option-group">
                <div className="option-heading">
                  <span>SELECT COLOUR</span><span>{selectedColor.toUpperCase()}</span>
                </div>
                <div className="option-values">
                  {(product.colors ?? ["Black", "White"]).map((color) => (
                    <button
                      type="button"
                      key={color}
                      className={`option-button color-option ${selectedColor === color ? "selected" : ""}`}
                      onClick={() => setSelectedColor(color)}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="primary-button product-add-button"
              disabled={(product.stock ?? 1) < 1}
              onClick={() => addToCart(product, selectedSize, selectedColor)}
            >
              {(product.stock ?? 1) < 1 ? "OUT OF STOCK" : "ADD TO BAG"} <ShoppingBag size={17} />
            </button>
           </div>
        </section>

        <section className="product-reviews">
          <div className="section-heading"><div><span className="eyebrow">CUSTOMER FEEDBACK</span><h2>REAL <span>REVIEWS.</span></h2></div><span className="collection-count">{reviews.length} APPROVED</span></div>
          <div className="review-list">{reviews.length ? reviews.map((review) => <article className="review-card" key={review.id}><strong>{review.customer_name} · {"★".repeat(review.rating)}</strong><p>{review.review_text}</p><small>{new Date(review.created_at).toLocaleDateString()}</small></article>) : <p className="review-empty">No approved reviews yet. Verified customers can share feedback after delivery.</p>}</div>
          <form className="review-submit-form" onSubmit={submitReview}>
            <h3>Submit a verified review</h3><p>Reviews are accepted only after the order is marked delivered.</p>
            <div className="review-form-grid"><input required placeholder="Order number (BNB-…)" value={reviewForm.orderNumber} onChange={e => setReviewForm({...reviewForm,orderNumber:e.target.value})} /><input required placeholder="Phone used for order" value={reviewForm.phone} onChange={e => setReviewForm({...reviewForm,phone:e.target.value})} /><input required placeholder="Your name" value={reviewForm.name} onChange={e => setReviewForm({...reviewForm,name:e.target.value})} /><select value={reviewForm.rating} onChange={e => setReviewForm({...reviewForm,rating:Number(e.target.value)})}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} Star{n>1?"s":""}</option>)}</select></div>
            <textarea required minLength={5} maxLength={1200} placeholder="Write your review…" value={reviewForm.text} onChange={e => setReviewForm({...reviewForm,text:e.target.value})} />
            <button type="submit" className="primary-button">SUBMIT REVIEW <ArrowRight size={16} /></button>{reviewMessage && <p className="review-message">{reviewMessage}</p>}
          </form>
        </section>

        <section className="related-products">
          <div className="section-heading">
            <div>
              <span className="eyebrow">COMPLETE YOUR ROTATION</span>
              <h2>YOU MAY ALSO <span>LIKE.</span></h2>
            </div>
            <a
              href="/collections"
              className="view-all"
              onClick={() => navigate("/collections")}
            >
              VIEW ALL <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="product-grid">
            {relatedProducts.map((related, index) => renderProductCard(related, index))}
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="site-shell">
      <AnimatePresence>
        {introVisible && (
          <motion.div
            className="opening-screen"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.65, ease: "easeInOut" } }}
          >
            <motion.div
              className="opening-content"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            >
              <div className="opening-logo">B</div>
              <div className="opening-wordmark">BELL<span>n</span>BUY</div>
              <div className="opening-tagline">MINIMAL STREETWEAR · PAKISTAN</div>
              <div className="opening-progress">
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.8, ease: "easeInOut" }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="cursor-glow" ref={cursorRef} aria-hidden="true"><span className="cursor-core" /></div>
      {renderHeader()}

      <AnimatePresence mode="sync">
        <motion.div
          key={route.page === "product" ? `product-${route.productId}` : route.page}
          className="page-transition"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {route.page === "home" && renderHomePage()}
          {route.page === "collections" && renderCollectionsPage()}
          {route.page === "product" &&
            (selectedProduct ? (
              renderProductPage(selectedProduct)
            ) : (
              <main className="collections-page">
                <div className="collections-header">
                  <h1>PRODUCT <span>NOT FOUND.</span></h1>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => navigate("/collections")}
                  >
                    BROWSE COLLECTIONS <ArrowRight size={17} />
                  </button>
                </div>
              </main>
            ))}
        </motion.div>
      </AnimatePresence>

      {renderFooter()}

      <AnimatePresence>
        {cartOpen && (
          <>
            <motion.div
              className="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCartOpen(false)}
            />
            <motion.aside
              className="cart-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.3 }}
            >
              <div className="drawer-header">
                <h2>YOUR BAG <span>({cartCount})</span></h2>
                <button type="button" onClick={() => setCartOpen(false)} aria-label="Close cart">
                  <X />
                </button>
              </div>
              {cart.length === 0 ? (
                <div className="empty-cart">
                  <ShoppingBag size={38} />
                  <h3>Your bag is empty.</h3>
                  <p>Discover your next everyday essential.</p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setCartOpen(false)}
                  >
                    CONTINUE SHOPPING
                  </button>
                </div>
              ) : (
                <>
                  <div className="cart-items">
                    {cart.map((item) => (
                      <div className="cart-item" key={`${item.product.id}-${item.size}-${item.color}`}>
                        <img src={item.product.image} alt={item.product.name} />
                        <div className="cart-item-info">
                          <h3>{item.product.name}</h3>
                          <p>{formatPrice(item.product.price)} · {item.color} · Size {item.size}</p>
                          <div className="quantity-control">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.product.id, item.size, item.color, -1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus size={13} />
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.product.id, item.size, item.color, 1)}
                              aria-label="Increase quantity"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                        <strong>{formatPrice(item.product.price * item.quantity)}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="cart-summary">
                    <div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
                    <p>Delivery charges calculated at checkout.</p>
                    <button
                      type="button"
                      className="primary-button checkout-button"
                      onClick={() => { setCheckoutError(""); setDeliveryConfirmed(false); setCartOpen(false); setCheckoutOpen(true); }}
                    >
                      CONTINUE TO CHECKOUT <ArrowRight size={17} />
                    </button>
                  </div>
                </>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {checkoutOpen && (
          <motion.div className="checkout-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
            <motion.section className="checkout-panel" initial={{y:24,opacity:0}} animate={{y:0,opacity:1}} exit={{y:20,opacity:0}}>
              <div className="checkout-heading"><div><span className="eyebrow">BELLnBUY / SECURE COD CHECKOUT</span><h2>Complete your <span>order.</span></h2></div><button type="button" onClick={()=>{setCheckoutOpen(false);setCheckoutStep("details");setTermsAccepted(false);setCheckoutError("");}} aria-label="Close checkout"><X /></button></div>
              {checkoutStep === "details" ? <form onSubmit={event=>{event.preventDefault();setCheckoutError("");if(!deliveryConfirmed){setCheckoutError("Please confirm the Rs.200 delivery charge before continuing.");return;}setCheckoutStep("terms");}} className="checkout-form">
                <div className="checkout-fields">
                  <label>Full name<input required minLength={2} maxLength={100} value={checkoutForm.name} onChange={e=>setCheckoutForm({...checkoutForm,name:e.target.value})} /></label>
                  <label>WhatsApp number (required)<input required type="tel" minLength={10} maxLength={18} placeholder="03XXXXXXXXX" value={checkoutForm.phone} onChange={e=>setCheckoutForm({...checkoutForm,phone:e.target.value})} /></label>
                  <label>Email (optional)<input type="email" value={checkoutForm.email} onChange={e=>setCheckoutForm({...checkoutForm,email:e.target.value})} /></label>
                  <label>City<input required value={checkoutForm.city} onChange={e=>setCheckoutForm({...checkoutForm,city:e.target.value})} /></label>
                  <label className="checkout-address">Complete shipping address<textarea required minLength={8} maxLength={500} value={checkoutForm.address} onChange={e=>setCheckoutForm({...checkoutForm,address:e.target.value})} /></label>
                  <label className="checkout-address">Order note (optional)<textarea value={checkoutForm.note} onChange={e=>setCheckoutForm({...checkoutForm,note:e.target.value})} /></label>
                </div>
                <div className="checkout-total"><div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div><div><span>Delivery charges</span><strong>Rs. 200</strong></div><div className="checkout-grand-total"><span>Total payable</span><strong>{formatPrice(subtotal+200)}</strong></div></div>
                <label className="delivery-confirm"><input type="checkbox" checked={deliveryConfirmed} onChange={e=>setDeliveryConfirmed(e.target.checked)} required /> I understand that Rs.200 delivery charges will be added. Estimated delivery is 3–4 days after advance payment and order confirmation.</label>
                {checkoutError && <p className="checkout-error">{checkoutError}</p>}
                {!isSupabaseConfigured && <p className="checkout-error">Database key is not configured in the project environment yet.</p>}
                <button type="submit" className="primary-button checkout-submit" disabled={checkoutBusy || !isSupabaseConfigured}>DONE — REVIEW TERMS <ArrowRight size={17}/></button>
              </form> : <div className="checkout-terms-step">
                <span className="eyebrow">BELLnBUY / ORDER TERMS</span>
                <h3>Terms &amp; Conditions</h3>
                <ul>
                  <li>Order submit hone ke baad BELLnBUY team aapke diye gaye WhatsApp number par order number aur order details ke sath confirmation message bhejegi.</li>
                  <li>Order confirm karne ke liye total payable amount ka <strong>50% advance payment</strong> zaroori hai. Ye 50% amount product subtotal aur Rs.200 delivery charges mila kar calculate hoga.</li>
                  <li>Payment details team WhatsApp par share karegi. Advance receive aur verify hone ke baad hi order confirmed samjha jayega.</li>
                  <li>Delivery charges fixed <strong>Rs.200</strong> hain aur total payable amount mein add honge.</li>
                  <li>Estimated delivery order confirmation ke baad <strong>3–4 working days</strong> hai.</li>
                </ul>
                <div className="checkout-total"><div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div><div><span>Delivery charges</span><strong>Rs. 200</strong></div><div className="checkout-grand-total"><span>Total payable</span><strong>{formatPrice(subtotal+200)}</strong></div><div><span>50% advance required</span><strong>{formatPrice(Math.ceil((subtotal+200)/2))}</strong></div></div>
                <label className="delivery-confirm"><input type="checkbox" checked={termsAccepted} onChange={e=>setTermsAccepted(e.target.checked)} /> I have read and agree to the Terms &amp; Conditions.</label>
                {checkoutError && <p className="checkout-error">{checkoutError}</p>}
                <div className="checkout-terms-actions"><button type="button" className="text-button" onClick={()=>setCheckoutStep("details")}>BACK TO DETAILS</button><button type="button" className="primary-button checkout-submit" disabled={checkoutBusy || !termsAccepted || !isSupabaseConfigured} onClick={()=>void placeOrder()}>{checkoutBusy ? "SAVING ORDER…" : "ACCEPT & PLACE ORDER"} <ArrowRight size={17}/></button></div>
              </div>}
            </motion.section>
          </motion.div>
        )}
        {orderConfirmation && (
          <motion.div className="checkout-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
            <section className="order-success-panel"><div className="order-success-icon"><Check size={30}/></div><span className="eyebrow">BELLnBUY / ORDER REQUEST RECEIVED</span><h2>Thank you for <span>your request.</span></h2><p>Your order request has been saved. It is not confirmed until our team verifies your 50% advance payment.</p><div className="order-number-box"><small>YOUR ORDER NUMBER</small><strong>{orderConfirmation.orderNumber}</strong></div><div className="order-success-total"><span>Total payable (including Rs.200 delivery)</span><strong>{formatPrice(orderConfirmation.total)}</strong></div><p className="order-delivery-copy">Our team will WhatsApp you the order number and details. Pay the 50% advance shared by the team; delivery is expected 3–4 working days after confirmation.</p><p className="notification-status">{notificationMessage}</p><button className="primary-button" onClick={()=>{setOrderConfirmation(null);setNotificationMessage("");navigate("/home");}}>CONTINUE SHOPPING <ArrowRight size={16}/></button></section>
          </motion.div>
        )}
      </AnimatePresence>
      {!adminOpen && !checkoutOpen && <>
        <a className="floating-whatsapp" href="https://wa.me/923452758681?text=I%20need%20help%20with%20BELLnBUY." target="_blank" rel="noreferrer" aria-label="WhatsApp Help"><MessageCircle size={22}/><span>WhatsApp Help</span></a>
        <div className="store-assistant">
          <AnimatePresence>{assistantOpen && <motion.section className="assistant-panel" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:12}}>
            <header><div><strong>BELLnBUY Assistant</strong><small>Product & order help · FAQ support</small></div><button type="button" onClick={()=>setAssistantOpen(false)} aria-label="Close assistant"><X size={18}/></button></header>
            <div className="assistant-messages" aria-live="polite">{assistantMessages.map((m,i)=><div key={i} className={"assistant-message "+m.role}>{m.text}</div>)}</div>
            <form className="assistant-compose" onSubmit={event=>{event.preventDefault();sendAssistantMessage();}}>
              <input value={assistantInput} onChange={event=>setAssistantInput(event.target.value)} placeholder="Ask in English or Roman Urdu…" aria-label="Ask BELLnBUY assistant"/>
              <button type="submit" aria-label="Send" disabled={!assistantInput.trim()}><Send size={17}/></button>
            </form>
          </motion.section>}</AnimatePresence>
          <button type="button" className="assistant-launcher" onClick={()=>setAssistantOpen(v=>!v)} aria-label="Open BELLnBUY assistant"><Bot size={23} strokeWidth={1.8}/></button>
        </div>
      </>}
      {adminOpen && <AdminDashboard onClose={()=>{setAdminOpen(false);if(window.location.pathname==="/admin"){window.history.pushState({}, "", "/");setRoute({page:"home"});}}} />}
    </div>
  );
}