export type SiteContentField = {
  key: string;
  label: string;
  section: string;
  type: "text" | "textarea" | "image";
  value: string;
};

export const siteContentFields: SiteContentField[] = [
  { key:"announcement", label:"Announcement bar", section:"Header & Navigation", type:"text", value:"PREMIUM STREETWEAR · CRAFTED FOR EVERYDAY LUXURY · PAKISTAN" },
  { key:"hero_eyebrow", label:"Hero small heading", section:"Homepage Hero", type:"text", value:"THE NEW STANDARD OF STREETWEAR" },
  { key:"hero_title", label:"Hero main heading", section:"Homepage Hero", type:"textarea", value:"WEAR YOUR\nOWN IDENTITY." },
  { key:"hero_description", label:"Hero description", section:"Homepage Hero", type:"textarea", value:"Minimal design. Premium comfort. Streetwear made for those who move differently." },
  { key:"hero_primary_button", label:"Hero main button", section:"Homepage Hero", type:"text", value:"EXPLORE COLLECTION" },
  { key:"hero_secondary_button", label:"Hero secondary button", section:"Homepage Hero", type:"text", value:"OUR STORY" },
  { key:"hero_image", label:"Hero main image", section:"Homepage Hero", type:"image", value:"https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200" },
  { key:"hero_image_caption", label:"Hero image caption", section:"Homepage Hero", type:"text", value:"THE ESSENTIAL COLLECTION" },
  { key:"hero_floating_top", label:"Hero floating label (top)", section:"Homepage Hero", type:"text", value:"DESIGNED" },
  { key:"hero_floating_title", label:"Hero floating label (main)", section:"Homepage Hero", type:"text", value:"TO STAND OUT." },
  { key:"hero_floating_bottom", label:"Hero floating label (bottom)", section:"Homepage Hero", type:"text", value:"MADE TO BE YOURS." },
  { key:"brand_strip", label:"Brand strip messages (separate with ·)", section:"Homepage Sections", type:"text", value:"MINIMAL DESIGN · PREMIUM QUALITY · EVERYDAY LUXURY · BUILT DIFFERENT" },
  { key:"arrivals_eyebrow", label:"New arrivals small heading", section:"Homepage Sections", type:"text", value:"THE LATEST DROP / 2026" },
  { key:"arrivals_title", label:"New arrivals heading", section:"Homepage Sections", type:"text", value:"FRESH ARRIVALS." },
  { key:"arrivals_button", label:"New arrivals button", section:"Homepage Sections", type:"text", value:"VIEW COLLECTION" },
  { key:"manifesto_eyebrow", label:"Our story small heading", section:"Our Story", type:"text", value:"MORE THAN JUST CLOTHING" },
  { key:"manifesto_title", label:"Our story heading", section:"Our Story", type:"textarea", value:"LESS NOISE.\nMORE IDENTITY." },
  { key:"manifesto_description", label:"Our story paragraph", section:"Our Story", type:"textarea", value:"BELLnBUY is built around the idea that great style doesn't need to be complicated. Clean silhouettes, considered details and everyday comfort." },
  { key:"manifesto_button", label:"Our story button", section:"Our Story", type:"text", value:"DISCOVER OUR STORY" },
  { key:"shop_eyebrow", label:"Shop small heading", section:"Shop Section", type:"text", value:"FIND YOUR EVERYDAY ESSENTIAL" },
  { key:"shop_title", label:"Shop heading", section:"Shop Section", type:"text", value:"THE COLLECTION." },
  { key:"quality_image", label:"Quality section image", section:"Quality Section", type:"image", value:"https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=1200" },
  { key:"quality_eyebrow", label:"Quality small heading", section:"Quality Section", type:"text", value:"QUALITY IN EVERY DETAIL" },
  { key:"quality_title", label:"Quality heading", section:"Quality Section", type:"text", value:"COMFORT IS A STATEMENT." },
  { key:"quality_description", label:"Quality paragraph", section:"Quality Section", type:"textarea", value:"Thoughtful everyday essentials with a focus on comfort, quality and a timeless streetwear identity." },
  { key:"quality_point_1", label:"Quality point 1", section:"Quality Section", type:"text", value:"PREMIUM COTTON" },
  { key:"quality_point_2", label:"Quality point 2", section:"Quality Section", type:"text", value:"RELAXED SILHOUETTES" },
  { key:"quality_point_3", label:"Quality point 3", section:"Quality Section", type:"text", value:"EVERYDAY COMFORT" },
  { key:"quality_button", label:"Quality button", section:"Quality Section", type:"text", value:"SHOP THE DROP" },
  { key:"newsletter_eyebrow", label:"Contact section small heading", section:"Contact & Footer", type:"text", value:"STAY IN THE LOOP" },
  { key:"newsletter_title", label:"Contact section heading", section:"Contact & Footer", type:"text", value:"DON'T MISS THE DROP." },
  { key:"newsletter_description", label:"Contact section paragraph", section:"Contact & Footer", type:"text", value:"New collections. Fresh releases. BELLnBUY updates." },
  { key:"newsletter_button", label:"Contact section button", section:"Contact & Footer", type:"text", value:"FOLLOW ON INSTAGRAM" },
  { key:"newsletter_note", label:"Contact section bottom note", section:"Contact & Footer", type:"text", value:"SECURE YOUR ORDER WITH CASH ON DELIVERY." },
  { key:"footer_tagline", label:"Footer tagline", section:"Contact & Footer", type:"text", value:"Crafted for everyday luxury." },
  { key:"footer_bottom", label:"Footer bottom message", section:"Contact & Footer", type:"text", value:"MADE FOR EVERYDAY LUXURY." },
  { key:"nav_shop", label:"Navigation: Shop", section:"Header & Navigation", type:"text", value:"SHOP" },
  { key:"nav_arrivals", label:"Navigation: New arrivals", section:"Header & Navigation", type:"text", value:"NEW ARRIVALS" },
  { key:"nav_story", label:"Navigation: Our story", section:"Header & Navigation", type:"text", value:"OUR STORY" },
  { key:"nav_collections", label:"Navigation: Collections", section:"Header & Navigation", type:"text", value:"COLLECTIONS" },
  { key:"nav_contact", label:"Navigation: Contact", section:"Header & Navigation", type:"text", value:"CONTACT" },
  { key:"collections_eyebrow", label:"Collections small heading", section:"Collections Page", type:"text", value:"BELLnBUY / THE COMPLETE EDIT" },
  { key:"collections_title", label:"Collections page heading", section:"Collections Page", type:"text", value:"ALL COLLECTIONS." },
  { key:"collections_description", label:"Collections page description", section:"Collections Page", type:"text", value:"Explore every BELLnBUY essential in one place." },
  { key:"collections_bottom_left", label:"Collections bottom left message", section:"Collections Page", type:"text", value:"MADE FOR EVERYDAY LUXURY." },
  { key:"collections_bottom_right", label:"Collections bottom right message", section:"Collections Page", type:"text", value:"MORE DROPS COMING SOON." },
  { key:"footer_explore_title", label:"Footer explore column title", section:"Contact & Footer", type:"text", value:"EXPLORE" },
  { key:"footer_information_title", label:"Footer information column title", section:"Contact & Footer", type:"text", value:"INFORMATION" },
  { key:"footer_contact_title", label:"Footer contact column title", section:"Contact & Footer", type:"text", value:"GET IN TOUCH" },
  { key:"footer_social_label", label:"Footer social link label", section:"Contact & Footer", type:"text", value:"INSTAGRAM" },
  { key:"footer_email_label", label:"Footer email link label", section:"Contact & Footer", type:"text", value:"Email us" },
  { key:"footer_country_line", label:"Footer delivery line", section:"Contact & Footer", type:"text", value:"Pakistan · Countrywide Delivery" },
  { key:"footer_delivery_line", label:"Footer COD delivery line", section:"Contact & Footer", type:"text", value:"Cash on Delivery · Rs.200 Delivery" },
  { key:"footer_copyright", label:"Footer copyright", section:"Contact & Footer", type:"text", value:"© 2026 BELLnBUY. ALL RIGHTS RESERVED." },
];

export const defaultSiteContent: Record<string, string> = Object.fromEntries(
  siteContentFields.map((field) => [field.key, field.value]),
);
