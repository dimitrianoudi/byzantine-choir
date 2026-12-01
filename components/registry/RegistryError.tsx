import styles from "@/components/registry/registry.module.css";

export default function RegistryError({ message }: { message: string }) {
  return (
    <div className={styles.shell}>
      <section className={styles.errorState}>
        <h1 className="font-heading text-2xl font-bold">
          Το μητρώο δεν είναι ακόμη διαθέσιμο
        </h1>
        <p className="mt-3 text-sm text-muted">{message}</p>
        <p className="mt-2 text-xs text-muted">
          Ενεργοποιήστε το Google Sheets API και κοινοποιήστε το Sheet στο
          service account του site.
        </p>
      </section>
    </div>
  );
}
