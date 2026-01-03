"use client";

import React, { ReactNode } from "react";
import { motion, Variants } from "framer-motion";

interface AnimatedTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  staggerChildren?: number;
  tag?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span" | "div";
  children?: ReactNode;
}

// Компонент для анимации отдельной буквы
const AnimatedLetter: React.FC<{ letter: string; delay: number }> = ({ letter, delay }) => {
  const child = {
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: {
        type: "spring",
        damping: 12,
        stiffness: 100,
        duration: 0.05,
        delay,
      },
    },
    hidden: {
      opacity: 0,
      x: -5,
      y: 0,
      transition: {
        type: "spring",
        damping: 12,
        stiffness: 100,
        duration: 0.05,
      },
    },
  };

  return (
    <motion.span
      variants={child}
      initial="hidden"
      animate="visible"
      style={{ display: "inline-block" }}
    >
      {letter === " " ? "\u00A0" : letter}
    </motion.span>
  );
};

export const AnimatedText: React.FC<AnimatedTextProps> = ({
  text,
  className = "",
  delay = 0.3,
  staggerChildren = 0.03,
}) => {
  // Создаем массив со всеми символами текста
  const letters = Array.from(text);

  return (
    <h1 className={className}>
      {letters.map((letter, index) => (
        <AnimatedLetter 
          key={`letter-${index}`} 
          letter={letter} 
          delay={delay + index * staggerChildren} 
        />
      ))}
    </h1>
  );
};

// Компонент для анимации заголовка с разными цветами
export const AnimatedHeading: React.FC<{
  text: string;
  highlightText: string;
  className?: string;
  highlightClassName?: string;
  delay?: number;
  staggerChildren?: number;
}> = ({
  text,
  highlightText,
  className = "",
  highlightClassName = "text-primary",
  delay = 0.3,
  staggerChildren = 0.03,
}) => {
  // Разделяем текст на части: до, подсвеченный текст и после
  const parts = text.split(highlightText);
  let currentIndex = 0;

  return (
    <h1 className={className}>
      {parts.map((part, partIndex) => (
        <React.Fragment key={`part-${partIndex}`}>
          {/* Часть текста до/после подсвеченного текста */}
          {Array.from(part).map((letter) => {
            const letterIndex = currentIndex++;
            return (
              <AnimatedLetter
                key={`letter-${letterIndex}`}
                letter={letter}
                delay={delay + letterIndex * staggerChildren}
              />
            );
          })}

          {/* Подсвеченный текст (кроме последней части) */}
          {partIndex < parts.length - 1 && (
            <span className={highlightClassName}>
              {Array.from(highlightText).map((letter) => {
                const letterIndex = currentIndex++;
                return (
                  <AnimatedLetter
                    key={`highlight-letter-${letterIndex}`}
                    letter={letter}
                    delay={delay + letterIndex * staggerChildren}
                  />
                );
              })}
            </span>
          )}
        </React.Fragment>
      ))}
    </h1>
  );
};

// Компонент для циклической анимации заголовка
export const CyclicAnimatedHeading: React.FC<{
  text: string;
  className?: string;
  highlight?: boolean;
}> = ({ text, className = "", highlight = false }) => {
  // Split text into words instead of letters to maintain word integrity
  const words = text.split(' ');
  
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { 
        staggerChildren: 0.05,
        delayChildren: 0.1
      }
    }
  };
  
  const wordVariants: Variants = {
    hidden: { y: 20, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: {
        type: "spring",
        damping: 10
      }
    }
  };
  
  const letterVariants: Variants = {
    animate: (i: number) => ({
      y: [0, -10, 0],
      scale: [1, 1, 1],
      rotate: [0, 0, 0],
      transition: {
        duration: 3,
        repeat: Infinity,
        repeatType: "loop",
        ease: "easeInOut",
        delay: i * 0.08,
        times: [0, 0.4, 1]
      }
    })
  };
  
  return (
    <motion.h1
      className={className}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      style={{ whiteSpace: "normal", wordBreak: "normal", wordWrap: "break-word" }}
    >
      {words.map((word, wordIndex) => (
        <React.Fragment key={`word-${wordIndex}`}>
          <motion.span
            variants={wordVariants}
            style={{ 
              display: "inline-block", 
              marginRight: wordIndex < words.length - 1 ? "0.15em" : 0
            }}
          >
            {Array.from(word).map((letter, letterIndex) => (
              <motion.span
                key={`letter-${wordIndex}-${letterIndex}`}
                custom={(wordIndex * 10) + letterIndex}
                animate="animate"
                variants={letterVariants}
                style={{ display: "inline-block", originX: "50%", originY: "50%" }}
              >
                {letter}
              </motion.span>
            ))}
          </motion.span>
          {/* Add a minimal space after each word except the last one */}
          {wordIndex < words.length - 1 && (
            <span style={{ display: "inline-block", width: "0.1em" }}></span>
          )}
        </React.Fragment>
      ))}
    </motion.h1>
  );
};

export default AnimatedHeading; 