"use client";

import React, { useState } from "react";
import { 
  IconSparkles, 
  IconSend, 
  IconPaperclip,
  IconPhoto,
  IconMicrophone,
} from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface Message {
  id: string;
  sender: "user" | "ai";
  content: string;
  timestamp: Date;
  metadata?: {
    id?: string;
    title?: string;
  };
}

interface AIAssistantSidebarProps {
  className?: string;
}

export function AIAssistantSidebar({ className }: AIAssistantSidebarProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      sender: "user",
      content: "Привет Daxa, можешь проверить расхождения в выручке по сравнению с прогнозируемыми значениями?",
      timestamp: new Date(),
      metadata: { id: "#6283439" },
    },
    {
      id: "2",
      sender: "ai",
      content: "Основные отклонения по месяцам",
      timestamp: new Date(),
      metadata: {
        title: "Основные отклонения по месяцам",
      },
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      sender: "user",
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, newMessage]);
    setInputValue("");

    // Placeholder для AI ответа
    setTimeout(() => {
      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        sender: "ai",
        content: "К сожалению, AI Assistant пока в разработке. Скоро здесь появится умный помощник для работы с данными!",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiResponse]);
    }, 1000);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          className={cn(
            "fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:bg-primary/90 transition-colors",
            className
          )}
        >
          <IconSparkles className="h-6 w-6" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[380px] sm:w-[400px] p-0 flex flex-col">
        <SheetHeader className="p-4 border-b border-border bg-muted/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <IconSparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle>AI Assistant</SheetTitle>
              <SheetDescription>Daxa</SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Messages */}
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3",
                  message.sender === "user" ? "flex-row-reverse" : "flex-row"
                )}
              >
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarFallback
                    className={cn(
                      message.sender === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {message.sender === "user" ? "Вы" : "AI"}
                  </AvatarFallback>
                </Avatar>
                <div
                  className={cn(
                    "flex-1 space-y-1 flex flex-col",
                    message.sender === "user" ? "items-end" : "items-start"
                  )}
                >
                  {message.metadata?.title && (
                    <div className="text-sm font-medium text-muted-foreground mb-1">
                      {message.metadata.title}
                    </div>
                  )}
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-2 max-w-[85%]",
                      message.sender === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    )}
                  >
                    <p className="text-sm whitespace-pre-wrap break-words">
                      {message.content}
                    </p>
                  </div>
                  {message.metadata?.id && (
                    <Badge variant="outline" className="text-xs w-fit">
                      ID: {message.metadata.id}
                    </Badge>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {format(message.timestamp, "HH:mm")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Input */}
        <div className="p-4 border-t border-border bg-muted/50 space-y-2">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Введите ваш запрос к AI Assistant..."
            className="bg-background"
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <IconPaperclip className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <IconPhoto className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <IconMicrophone className="h-4 w-4" />
              </Button>
            </div>
            <Button onClick={handleSend} size="sm" className="gap-2">
              <IconSend className="h-4 w-4" />
              Отправить
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
