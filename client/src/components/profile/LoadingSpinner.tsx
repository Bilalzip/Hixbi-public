// components/profile/LoadingSpinner.tsx
export const LoadingSpinner = () => {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-zinc-600 border-t-zinc-300 rounded-full animate-spin"></div>
      </div>
    );
  };