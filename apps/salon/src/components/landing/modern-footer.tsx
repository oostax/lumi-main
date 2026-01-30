"use client";

import React from "react";
import { motion } from "framer-motion";
import { LinkWithLoading } from "@/components/link-with-loading";
import { useSiteSettings } from "@/components/site-settings-provider";
import { Mail, Phone, MapPin, Instagram, Facebook, Twitter } from "lucide-react";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";

export function ModernFooter() {
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig();
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  const footerLinks = [
    {
      title: "Навигация",
      links: [
        { label: "Главная", href: "/" },
        { label: industryConfig.terminology.services.charAt(0).toUpperCase() + industryConfig.terminology.services.slice(1), href: "/services" },
        { label: industryConfig.terminology.specialists.charAt(0).toUpperCase() + industryConfig.terminology.specialists.slice(1), href: "/stylists" },
        { label: "Запись", href: "/booking" },
        { label: "Контакты", href: "/contacts" },
      ],
    },
    {
      title: "Компания",
      links: [
        { label: "О нас", href: "/about" },
        { label: "Блог", href: "/blog" },
        { label: "Карьера", href: "/careers" },
        { label: "Партнерам", href: "/partners" },
      ],
    },
    {
      title: "Поддержка",
      links: [
        { label: "Помощь", href: "/help" },
        { label: "FAQ", href: "/faq" },
        { label: "Политика конфиденциальности", href: "/privacy" },
        { label: "Условия использования", href: "/terms" },
      ],
    },
  ];

  const socialLinks = [
    { icon: <Instagram className="w-5 h-5" />, href: settings.footerInstagramLink || "#", label: "Instagram" },
    { icon: <Facebook className="w-5 h-5" />, href: "#", label: "Facebook" },
    { icon: <Twitter className="w-5 h-5" />, href: "#", label: "Twitter" },
  ];

  return (
    <footer className="relative border-t border-border/50 bg-muted/30 overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.02] dark:opacity-[0.05]" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main footer content */}
        <div className="py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12">
          {/* Company info */}
          <div className="lg:col-span-2 space-y-6">
            <div>
              <h3 className="text-2xl font-bold text-foreground mb-2">
                {settings.projectName || "Lumi"}
              </h3>
              <p className="text-muted-foreground max-w-md">
                {settings.footerDescription || "Современная платформа для управления бизнесом в сфере услуг"}
              </p>
            </div>

            {/* Contact info */}
            <div className="space-y-3">
              {settings.footerEmail && (
                <motion.a
                  href={`mailto:${settings.footerEmail}`}
                  className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors group"
                  whileHover={{ x: 5 }}
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <span>{settings.footerEmail}</span>
                </motion.a>
              )}
              
              {settings.footerPhone && (
                <motion.a
                  href={`tel:${settings.footerPhone}`}
                  className="flex items-center gap-3 text-muted-foreground hover:text-primary transition-colors group"
                  whileHover={{ x: 5 }}
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                    <Phone className="w-5 h-5 text-primary" />
                  </div>
                  <span>{settings.footerPhone}</span>
                </motion.a>
              )}
              
              {settings.footerAddress && (
                <motion.div
                  className="flex items-center gap-3 text-muted-foreground group"
                  whileHover={{ x: 5 }}
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 transition-colors">
                    <MapPin className="w-5 h-5 text-primary" />
                  </div>
                  <span>{settings.footerAddress}</span>
                </motion.div>
              )}
            </div>

            {/* Social links */}
            <div className="flex items-center gap-3">
              {socialLinks.map((social, index) => (
                <motion.a
                  key={index}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 hover:bg-primary hover:text-primary-foreground text-primary transition-all duration-300"
                  whileHover={{ scale: 1.1, rotate: 5 }}
                  whileTap={{ scale: 0.95 }}
                  aria-label={social.label}
                >
                  {social.icon}
                </motion.a>
              ))}
            </div>
          </div>

          {/* Links columns */}
          {footerLinks.map((section, index) => (
            <div key={index}>
              <h4 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">
                {section.title}
              </h4>
              <ul className="space-y-3">
                {section.links.map((link, linkIndex) => (
                  <li key={linkIndex}>
                    <LinkWithLoading
                      href={link.href}
                      className="text-muted-foreground hover:text-primary transition-colors inline-flex items-center group"
                    >
                      <span className="border-b border-transparent group-hover:border-primary transition-all">
                        {link.label}
                      </span>
                    </LinkWithLoading>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="py-8 border-t border-border/50">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <p>
              © {new Date().getFullYear()} {settings.organizationName || settings.projectName || "Lumi"}. 
              {settings.inn && ` ИНН: ${settings.inn}.`} Все права защищены.
            </p>
            <div className="flex items-center gap-6">
              <LinkWithLoading href="/privacy" className="hover:text-primary transition-colors">
                Политика конфиденциальности
              </LinkWithLoading>
              <LinkWithLoading href="/terms" className="hover:text-primary transition-colors">
                Условия использования
              </LinkWithLoading>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

