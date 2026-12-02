import { motion } from 'motion/react';

export function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white" role="status" aria-label="Loading">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative flex flex-col items-center"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
          className="text-5xl mb-8 relative z-10"
        >
          ⚾
        </motion.div>
        <div className="text-center">
          <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em] mb-2">14th Ward</p>
          <div className="flex items-center gap-1.5 justify-center">
            {[0, 0.2, 0.4].map((delay) => (
              <motion.div
                key={delay}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.5, repeat: Infinity, delay }}
                className="w-1.5 h-1.5 rounded-full bg-red-500"
              />
            ))}
          </div>
          <p className="mt-4 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Preparing the Diamond</p>
        </div>
      </motion.div>
    </div>
  );
}
