'use client';

import React, { useState, useEffect } from 'react';
import Image, { ImageProps } from 'next/image';
import { cn } from "@/lib/utils";

type ObjectFitType = 'cover' | 'contain' | 'fill' | 'none' | undefined;

interface OptimizedImageProps extends Omit<ImageProps, 'src' | 'alt'> {
  src: string | null | undefined;
  alt: string;
  fallbackSrc?: string;
  className?: string;
  containerClassName?: string;
  aspectRatio?: string;
  objectFit?: ObjectFitType;
}

/**
 * Оптимизированный компонент изображения с поддержкой fallback,
 * ленивой загрузкой и плейсхолдером
 */
export function OptimizedImage({
  src,
  alt,
  fallbackSrc = '/placeholder.jpg',
  width,
  height,
  className,
  containerClassName,
  aspectRatio = '1/1',
  objectFit = 'cover',
  ...props
}: OptimizedImageProps) {
  const [imgSrc, setImgSrc] = useState<string>(src || fallbackSrc);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  
  // Обновляем источник изображения когда меняется src
  useEffect(() => {
    if (src) {
      setImgSrc(src);
      setIsLoading(true);
      setError(false);
    } else {
      setImgSrc(fallbackSrc);
      setError(true);
    }
  }, [src, fallbackSrc]);

  // Определяем стиль для контейнера и изображения в зависимости от свойств
  const containerStyle = {
    position: 'relative',
    aspectRatio,
    overflow: 'hidden',
    width: width ? `${width}px` : '100%',
    height: height ? `${height}px` : 'auto',
  } as React.CSSProperties;
  
  // Стиль для плейсхолдера
  const placeholderStyle = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    background: 'linear-gradient(110deg, #ececec 8%, #f5f5f5 18%, #ececec 33%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s infinite linear',
    zIndex: isLoading ? 1 : -1,
    opacity: isLoading ? 1 : 0,
    transition: 'opacity 0.3s ease',
  } as React.CSSProperties;

  // Определяем объект fit для изображения
  const objectFitMap = {
    'cover': 'cover' as const,
    'contain': 'contain' as const,
    'fill': 'fill' as const,
    'none': 'none' as const,
  };
  
  const objectFitValue = objectFit ? objectFitMap[objectFit] || 'cover' : 'cover';
  
  // Определяем, использовать ли next/image или обычный img в зависимости от домена
  const isExternalImage = imgSrc.startsWith('http') && 
    !imgSrc.includes(window.location.hostname);

  return (
    <div 
      className={cn("relative overflow-hidden", containerClassName)} 
      style={containerStyle}
    >
      {/* Плейсхолдер, который отображается во время загрузки */}
      <div style={placeholderStyle} />
      
      {isExternalImage ? (
        // Для внешних изображений используем обычный тег img
        <img
          src={imgSrc}
          alt={alt}
          className={cn(
            "object-cover transition-opacity duration-300",
            isLoading && "opacity-0",
            error && "opacity-0",
            className
          )}
          style={{
            objectFit: objectFitValue,
          }}
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setError(true);
            setImgSrc(fallbackSrc);
          }}
          loading="lazy"
          {...props}
        />
      ) : (
        // Используем Next.js Image для локальных или поддерживаемых доменов
        <Image
          src={imgSrc}
          alt={alt}
          fill={!width || !height}
          width={width}
          height={height}
          className={cn(
            "transition-opacity duration-300",
            isLoading && "opacity-0",
            error && "opacity-0",
            className
          )}
          style={{
            objectFit: objectFitValue,
          }}
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setError(true);
            setImgSrc(fallbackSrc);
          }}
          priority={false}
          loading="lazy"
          {...props}
        />
      )}
    </div>
  );
}

// Добавляем стили для анимации плейсхолдера
if (typeof document !== 'undefined') {
  // Проверяем, существует ли уже стиль
  if (!document.getElementById('shimmer-animation-style')) {
    const style = document.createElement('style');
    style.id = 'shimmer-animation-style';
    style.innerHTML = `
      @keyframes shimmer {
        0% {
          background-position: -200% 0;
        }
        100% {
          background-position: 200% 0;
        }
      }
    `;
    document.head.appendChild(style);
  }
} 