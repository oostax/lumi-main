'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Компонент для отлова и обработки ошибок в дочерних компонентах
 * Предотвращает падение всего приложения при ошибке в отдельном компоненте
 */
class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    // Вызываем переданный обработчик ошибок, если он есть
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  resetError = (): void => {
    this.setState({
      hasError: false,
      error: null
    });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      // Если передан пользовательский fallback, используем его
      if (this.props.fallback) {
        return this.props.fallback;
      }
      
      // Иначе используем стандартный компонент с сообщением об ошибке
      return (
        <Alert variant="destructive" className="my-4 max-w-xl mx-auto">
          <AlertTitle>Произошла ошибка</AlertTitle>
          <AlertDescription>
            <p className="mb-2">
              В работе компонента произошла ошибка. Пожалуйста, попробуйте обновить страницу.
            </p>
            {this.state.error && (
              <p className="text-sm opacity-70">
                {this.state.error.toString()}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <Button 
                variant="outline" 
                onClick={this.resetError} 
                size="sm"
              >
                Попробовать снова
              </Button>
              <Button 
                variant="outline" 
                onClick={() => window.location.reload()} 
                size="sm"
              >
                Обновить страницу
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary; 