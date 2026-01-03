export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-pulse">
        <div className="h-10 w-56 bg-muted rounded mb-5 mx-auto"></div>
        <div className="h-4 w-72 bg-muted rounded mb-3 mx-auto"></div>
        <div className="h-4 w-64 bg-muted rounded mb-3 mx-auto"></div>
        <div className="h-4 w-60 bg-muted rounded mb-6 mx-auto"></div>
        <div className="h-10 w-full max-w-xs bg-muted rounded mx-auto"></div>
      </div>
    </div>
  );
} 