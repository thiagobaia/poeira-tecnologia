"use client";

type WizardAtmosphereProps = {
  /** Welcome = premium Poeira Tecnologia environment. Photo = subtler overlay on niche imagery. */
  variant?: "welcome" | "photo";
};

export function WizardAtmosphere({ variant = "welcome" }: WizardAtmosphereProps) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-[2]"
      aria-hidden
      data-variant={variant}
    >
      {variant === "welcome" ? (
        <>
          <div className="wizard-welcome-base" />
          <div className="wizard-welcome-orb wizard-welcome-orb--a" />
          <div className="wizard-welcome-orb wizard-welcome-orb--b" />
          <div className="wizard-welcome-orb wizard-welcome-orb--c" />
          <div className="wizard-welcome-glow" />
          <div className="wizard-welcome-radial" />
          <div className="wizard-welcome-vignette" />
        </>
      ) : (
        <>
          <div className="wizard-photo-ambient" />
          <div className="wizard-photo-vignette" />
        </>
      )}
    </div>
  );
}
