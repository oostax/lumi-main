"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Spinner } from "@/components/ui/spinner";

const formSchema = z.object({
  phone: z.string().min(10, "Телефон должен содержать не менее 10 цифр"),
});

type FormValues = z.infer<typeof formSchema>;

export default function PhoneEntryForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      phone: "",
    },
  });

  // Обновление пользователя с номером телефона
  const updateUserWithPhone = async (phone: string) => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Ошибка при обновлении пользователя");
      }
      
      // Set localStorage flags to prevent banner from showing again
      localStorage.setItem("phone_banner_dismissed", "true");
      localStorage.setItem("has_phone_verified", "true");
      
      toast.success("Номер телефона успешно добавлен. Теперь вы можете записаться на услуги!");
      
      // Редирект на главную страницу после небольшой паузы
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 2000);
    } catch (error) {
      console.error("Error updating user:", error);
      toast.error(error instanceof Error ? error.message : "Ошибка при обновлении данных пользователя");
    } finally {
      setIsLoading(false);
    }
  };
  
  // Обработка отправки формы
  const onSubmit = async (values: FormValues) => {
    await updateUserWithPhone(values.phone);
  };
  
  return (
    <div className="space-y-4">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Телефон</FormLabel>
                <FormControl>
                  <Input 
                    type="tel" 
                    placeholder="+7 (999) 123-45-67" 
                    {...field} 
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <Button 
            type="submit" 
            className="w-full mt-4"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Spinner size="sm" className="mr-2" />
                Сохранение...
              </>
            ) : "Сохранить и продолжить"}
          </Button>
          
          <p className="text-xs text-muted-foreground mt-4 text-center">
            После ввода номера телефона вы будете автоматически перенаправлены на главную страницу
          </p>
        </form>
      </Form>
    </div>
  );
} 