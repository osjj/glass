import type { NextConfig } from "next";
import { productRedirects } from "./src/data/product-redirects";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  allowedDevOrigins: ["127.0.0.1"],
  redirects() {
    return [
      ...productRedirects,
      {
        source: "/blog/cocktail-glassware-buying-guide",
        destination: "/blog/essential-cocktail-glass-types-bars-restaurants",
        permanent: true,
      },
      {
        source: "/blog/why-cosmetic-brands-need-custom-glass-bottles",
        destination: "/blog/why-glass-is-the-default-for-premium-skincare",
        permanent: true,
      },
      {
        source: "/blog/how-glassware-is-made-from-sand-to-container",
        destination: "/blog/oem-glassware-design-from-brief-to-shelf",
        permanent: true,
      },
      {
        source: "/blog/how-to-find-the-right-glass-factory-in-china",
        destination: "/blog/oem-glassware-design-from-brief-to-shelf",
        permanent: true,
      },
      {
        source: "/case-studies/garbo-hotel-glassware-color-customization",
        destination: "/blog/hotel-glassware-guestrooms-lounges",
        permanent: true,
      },
      {
        source: "/case-studies/glarivo-hotel-glassware-customization",
        destination: "/blog/hotel-glassware-guestrooms-lounges",
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.glarivoglass.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
