
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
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
  X,
} from "lucide-react";
import "./App.css";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  image: string;
  badge?: string;
  color: string;
};

const products: Product[] = [
  {
    id: 1,
    name: "Essential Oversized Tee",
    category: "Oversized Tees",
    price: 1349,
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900",
    badge: "BESTSELLER",
    color: "Black",
  },
  {
    id: 2,
    name: "Signature Drop Shoulder",
    category: "Oversized Tees",
    price: 1499,
    image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=900",
    badge: "NEW ARRIVAL",
    color: "White",
  },
  {
    id: 3,
    name: "Minimal Everyday Tee",
    category: "Essentials",
    price: 1349,
    image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900",
    color: "Cream",
  },
  {
    id: 4,
    name: "Urban Classic Tee",
    category: "Essentials",
    price: 1499,
    image: "https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?w=900",
    badge: "POPULAR",
    color: "Black",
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

export default function App() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<{ product: Product; quantity: number }[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        activeCategory === "All" ||
        product.category === activeCategory;

      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const subtotal = cart.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0
  );

  function addToCart(product: Product) {
    setCart((current) => {
      const existing = current.find(
        (item) => item.product.id === product.id
      );

      if (existing) {
        return current.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...current, { product, quantity: 1 }];
    });

    setCartOpen(true);
  }

  function updateQuantity(id: number, change: number) {
    setCart((current) =>
      current
        .map((item) =>
          item.product.id === id
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function toggleFavorite(id: number) {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  return (
    <div className="site-shell">
      <div className="announcement">
        <span>PREMIUM STREETWEAR</span>
        <span className="announcement-dot">✳</span>
        <span>CRAFTED FOR EVERYDAY LUXURY</span>
        <span className="announcement-dot">✳</span>
        <span>PAKISTAN</span>
      </div>

      <header className="navbar">
        <button
          className="icon-button mobile-menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        <nav className="desktop-nav">
          <a href="#shop">SHOP</a>
          <a href="#new-arrivals">NEW ARRIVALS</a>
          <a href="#about">OUR STORY</a>
        </nav>

        <a href="#home" className="brand-logo">
          BELL<span>n</span>BUY
          <small>MINIMAL STREETWEAR</small>
        </a>

        <div className="nav-actions">
          <button
            className="icon-button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search"
          >
            <Search />
          </button>

          <button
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
              <a href="#shop" onClick={() => setMenuOpen(false)}>SHOP</a>
              <a href="#new-arrivals" onClick={() => setMenuOpen(false)}>NEW ARRIVALS</a>
              <a href="#about" onClick={() => setMenuOpen(false)}>OUR STORY</a>
              <a href="#contact" onClick={() => setMenuOpen(false)}>CONTACT</a>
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
            <button onClick={() => { setSearchOpen(false); setSearch(""); }}>
              <X size={20} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main>
        <section className="hero" id="home">
          <div className="hero-glow hero-glow-one" />
          <div className="hero-glow hero-glow-two" />

          <div className="hero-content">
            <motion.div
              className="hero-copy"
              initial="hidden"
              animate="visible"
              variants={{
                visible: {
                  transition: { staggerChildren: 0.14 },
                },
              }}
            >
              <motion.div variants={reveal} className="eyebrow">
                <span className="eyebrow-line" />
                THE NEW STANDARD OF STREETWEAR
              </motion.div>

              <motion.h1 variants={reveal}>
                WEAR YOUR
                <br />
                <span>OWN</span> IDENTITY.
              </motion.h1>

              <motion.p variants={reveal}>
                Minimal design. Premium comfort.
                Streetwear made for those who move differently.
              </motion.p>

              <motion.div variants={reveal} className="hero-buttons">
                <a href="#shop" className="primary-button">
                  EXPLORE COLLECTION <ArrowUpRight size={17} />
                </a>
                <a href="#about" className="text-button">
                  OUR STORY <ArrowRight size={16} />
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
              <div className="hero-image-frame">
                <img
                  src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200"
                  alt="Minimal streetwear collection"
                />
                <div className="image-overlay" />
                <div className="image-caption">
                  <span>THE ESSENTIAL COLLECTION</span>
                  <ArrowUpRight size={19} />
                </div>
              </div>

              <div className="floating-label">
                <span>DESIGNED</span>
                <strong>TO STAND OUT.</strong>
                <span>MADE TO BE YOURS.</span>
              </div>

              <div className="hero-orbit">BELLnBUY · BELLnBUY ·</div>
            </motion.div>
          </div>

          <a href="#shop" className="scroll-indicator">
            SCROLL TO EXPLORE <ArrowDown size={15} />
          </a>
          <div className="hero-number">B / 001</div>
        </section>

        <section className="brand-strip">
          <span>MINIMAL DESIGN</span>
          <span>✳</span>
          <span>PREMIUM QUALITY</span>
          <span>✳</span>
          <span>EVERYDAY LUXURY</span>
          <span>✳</span>
          <span>BUILT DIFFERENT</span>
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
              <span className="eyebrow">THE LATEST DROP / 2026</span>
              <h2>FRESH <span>ARRIVALS.</span></h2>
            </div>
            <a href="#shop" className="view-all">
              VIEW COLLECTION <ArrowUpRight size={17} />
            </a>
          </motion.div>

          <div className="product-grid">
            {products.slice(0, 4).map((product, index) => (
              <motion.article
                className="product-card"
                key={product.id}
                variants={reveal}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                transition={{ delay: index * 0.09 }}
              >
                <div className="product-image">
                  <img src={product.image} alt={product.name} />
                  {product.badge && (
                    <span className="product-badge">{product.badge}</span>
                  )}
                  <button
                    className={`favorite-button ${favorites.includes(product.id) ? "active" : ""}`}
                    onClick={() => toggleFavorite(product.id)}
                    aria-label="Add to favorites"
                  >
                    <Heart size={18} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                  </button>
                  <button
                    className="quick-add"
                    onClick={() => addToCart(product)}
                  >
                    QUICK ADD <Plus size={16} />
                  </button>
                </div>
                <div className="product-information">
                  <div>
                    <h3>{product.name}</h3>
                    <p>{product.color} / PREMIUM COTTON</p>
                  </div>
                  <strong>{formatPrice(product.price)}</strong>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="manifesto" id="about">
          <div className="manifesto-decoration">B</div>
          <div className="manifesto-content">
            <span className="eyebrow">MORE THAN JUST CLOTHING</span>
            <h2>
              LESS NOISE.
              <br />
              <span>MORE IDENTITY.</span>
            </h2>
            <p>
              BELLnBUY is built around the idea that great style
              doesn't need to be complicated. Clean silhouettes,
              considered details and everyday comfort.
            </p>
            <a href="#contact" className="light-button">
              DISCOVER OUR STORY <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="manifesto-side">
            <span>01</span>
            <span>DESIGN WITH PURPOSE.</span>
          </div>
        </section>

        <section className="shop-section section-pad" id="shop">
          <div className="section-heading">
            <div>
              <span className="eyebrow">FIND YOUR EVERYDAY ESSENTIAL</span>
              <h2>THE <span>COLLECTION.</span></h2>
            </div>
            <span className="collection-count">
              {filteredProducts.length.toString().padStart(2, "0")} PRODUCTS
            </span>
          </div>

          <div className="filter-bar">
            <div className="category-filters">
              {categories.map((category) => (
                <button
                  key={category}
                  className={activeCategory === category ? "selected" : ""}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <span className="filter-label">
              COLLECTION <ChevronDown size={15} />
            </span>
          </div>

          <div className="product-grid">
            {filteredProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image">
                  <img src={product.image} alt={product.name} />
                  {product.badge && (
                    <span className="product-badge">{product.badge}</span>
                  )}
                  <button
                    className={`favorite-button ${favorites.includes(product.id) ? "active" : ""}`}
                    onClick={() => toggleFavorite(product.id)}
                    aria-label="Add to favorites"
                  >
                    <Heart size={18} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                  </button>
                  <button className="quick-add" onClick={() => addToCart(product)}>
                    QUICK ADD <Plus size={16} />
                  </button>
                </div>
                <div className="product-information">
                  <div>
                    <h3>{product.name}</h3>
                    <p>{product.color} / PREMIUM COTTON</p>
                  </div>
                  <strong>{formatPrice(product.price)}</strong>
                </div>
              </article>
            ))}
          </div>

          {filteredProducts.length === 0 && (
            <div className="empty-search">
              No products found. Try another search.
            </div>
          )}
        </section>

        <section className="quality-section">
          <div className="quality-image">
            <img
              src="https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=1200"
              alt="Premium fashion essentials"
            />
          </div>
          <div className="quality-copy">
            <span className="eyebrow">QUALITY IN EVERY DETAIL</span>
            <h2>COMFORT IS A <span>STATEMENT.</span></h2>
            <p>
              Thoughtful everyday essentials with a focus on comfort,
              quality and a timeless streetwear identity.
            </p>
            <div className="quality-points">
              <span><Check size={17} /> PREMIUM COTTON</span>
              <span><Check size={17} /> RELAXED SILHOUETTES</span>
              <span><Check size={17} /> EVERYDAY COMFORT</span>
            </div>
            <a href="#shop" className="primary-button">
              SHOP THE DROP <ArrowUpRight size={17} />
            </a>
          </div>
        </section>

        <section className="newsletter section-pad" id="contact">
          <span className="eyebrow">STAY IN THE LOOP</span>
          <h2>DON'T MISS <span>THE DROP.</span></h2>
          <p>New collections. Fresh releases. BELLnBUY updates.</p>
          <a
            href="https://www.instagram.com/bellnbuy/"
            target="_blank"
            rel="noreferrer"
            className="primary-button"
          >
            FOLLOW ON INSTAGRAM <ArrowUpRight size={17} />
          </a>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-main">
          <div className="footer-brand">
            <a href="#home" className="brand-logo footer-logo">
              BELL<span>n</span>BUY
              <small>MINIMAL STREETWEAR</small>
            </a>
            <p>Crafted for everyday luxury.</p>
            <a href="https://www.instagram.com/bellnbuy/" target="_blank" rel="noreferrer" className="social-link">
              <ArrowUpRight size={19} /> INSTAGRAM
            </a>
          </div>

          <div className="footer-column">
            <h4>EXPLORE</h4>
            <a href="#shop">Shop all</a>
            <a href="#new-arrivals">New arrivals</a>
            <a href="#about">Our story</a>
          </div>

          <div className="footer-column">
            <h4>INFORMATION</h4>
            <a href="#contact">Contact</a>
            <a href="#contact">Shipping information</a>
            <a href="#contact">Privacy policy</a>
          </div>

          <div className="footer-column">
            <h4>GET IN TOUCH</h4>
            <a href="mailto:teambnbworks@gmail.com">Email us</a>
            <span>Pakistan</span>
            <span>Cash on Delivery</span>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 BELLnBUY. ALL RIGHTS RESERVED.</span>
          <span>MADE FOR EVERYDAY LUXURY.</span>
          <a href="#home">BACK TO TOP ↑</a>
        </div>
      </footer>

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
                <button onClick={() => setCartOpen(false)} aria-label="Close cart">
                  <X />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="empty-cart">
                  <ShoppingBag size={38} />
                  <h3>Your bag is empty.</h3>
                  <p>Discover your next everyday essential.</p>
                  <button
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
                      <div className="cart-item" key={item.product.id}>
                        <img src={item.product.image} alt={item.product.name} />
                        <div className="cart-item-info">
                          <h3>{item.product.name}</h3>
                          <p>{formatPrice(item.product.price)}</p>
                          <div className="quantity-control">
                            <button onClick={() => updateQuantity(item.product.id, -1)} aria-label="Decrease quantity">
                              <Minus size={13} />
                            </button>
                            <span>{item.quantity}</span>
                            <button onClick={() => updateQuantity(item.product.id, 1)} aria-label="Increase quantity">
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                        <strong>{formatPrice(item.product.price * item.quantity)}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="cart-summary">
                    <div>
                      <span>Subtotal</span>
                      <strong>{formatPrice(subtotal)}</strong>
                    </div>
                    <p>Delivery charges calculated at checkout.</p>
                    <button
                      className="primary-button checkout-button"
                      onClick={() => {
                        alert("Checkout will be connected to the secure COD order system in the next development stage.");
                      }}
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
    </div>
  );
}
