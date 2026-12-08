import WoopShell from "@/components/WoopShell";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <WoopShell>
      {children}
    </WoopShell>
  );
}