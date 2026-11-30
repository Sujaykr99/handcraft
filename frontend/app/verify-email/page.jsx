import AccountLinkForm from "@/components/AccountLinkForm";
export const metadata = { title: "Verify email | HandArt", robots: { index: false }, referrer: "no-referrer" };
export default function Page() { return <AccountLinkForm mode="verify" />; }
