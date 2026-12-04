import React from "react";
import { motion } from "framer-motion";

export function AnimatedText({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.35, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ImageReveal({
  src,
  alt,
  className = "",
  lazy = true,
}: {
  src: string;
  alt: string;
  className?: string;
  lazy?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.85, scale: 0.99 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.4 }}
      className="overflow-hidden border border-[#26313B] bg-[#141A20]"
    >
      <img
        src={src}
        alt={alt}
        loading={lazy ? "lazy" : "eager"}
        className={`w-full object-cover ${className}`}
      />
    </motion.div>
  );
}
