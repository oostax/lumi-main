"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { Phone, AlertCircle, X } from "lucide-react";

export default function PhoneVerificationBanner() {
  const { data: session } = useSession();
  const router = useRouter();
  const [isVisible, setIsVisible] = useState(false);
  const [userChecked, setUserChecked] = useState(false);
  
  // Check if the user has a phone number
  useEffect(() => {
    // Don't do anything if session is loading or not available
    if (!session?.user) {
      return;
    }
    
    // Check if banner was dismissed or user has verified phone
    const isDismissed = localStorage.getItem("phone_banner_dismissed") === "true";
    const hasVerifiedPhone = localStorage.getItem("has_phone_verified") === "true";
    
    if (isDismissed || hasVerifiedPhone) {
      return;
    }
    
    if (!userChecked) {
      // Make API call to check user's phone number status
      fetch(`/api/users/${session.user.id}/check-phone`)
        .then(res => {
          if (!res.ok) {
            throw new Error(`Failed to check phone status: ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          if (!data.hasPhone) {
            console.log("User does not have phone number, showing banner");
            setIsVisible(true);
          } else {
            // If user has a phone, store this info to prevent future checks
            localStorage.setItem("has_phone_verified", "true");
            console.log("User has phone number, not showing banner");
          }
          setUserChecked(true);
        })
        .catch(error => {
          console.error("Error checking phone verification:", error);
          setUserChecked(true);
        });
    }
  }, [session, userChecked]);
  
  const handleVerify = () => {
    router.push("/phone-entry");
  };
  
  const handleDismiss = () => {
    setIsVisible(false);
    // Store a temporary flag in localStorage to not show again for the session
    localStorage.setItem("phone_banner_dismissed", "true");
    toast.info("Вы можете указать номер телефона позже в настройках профиля");
  };
  
  if (!isVisible) return null;
  
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="w-full bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800"
        >
          <div className="container py-3 px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                <AlertCircle className="h-5 w-5" />
                <p className="text-sm">
                  Для записи на услуги необходимо указать номер телефона
                </p>
              </div>
              
              <div className="flex items-center gap-2">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleDismiss}
                  className="text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-800"
                >
                  <X className="h-4 w-4" />
                  <span className="sr-only">Закрыть</span>
                </Button>
                
                <Button 
                  size="sm" 
                  onClick={handleVerify}
                  className="bg-amber-600 text-white hover:bg-amber-700"
                >
                  <Phone className="h-4 w-4 mr-1" />
                  Указать
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
} 