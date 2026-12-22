import { MessageSquare, MousePointerClick } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import ReviewsManager from "./reviews-manager.tsx";

type ManageDialogProps = {
  businessId: Id<"businesses">;
  name: string;
  visits: number;
};

export function VisitsCounter({ visits }: { visits: number }) {
  return (
    <div className="rounded-2xl bg-secondary p-6 text-center text-secondary-foreground">
      <MousePointerClick className="mx-auto size-8 opacity-80" />
      <p className="pt-2 font-serif text-5xl font-semibold">{visits.toLocaleString("es-CL")}</p>
      <p className="pt-1 text-sm opacity-90">Cantidad de visitas totales generadas por la app</p>
      <p className="pt-3 text-xs opacity-70">Incluye clics en tu perfil y en tus botones de contacto.</p>
    </div>
  );
}

export default function ManageDialog({ businessId, name, visits }: ManageDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="Reseñas y visitas">
          <MessageSquare className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="truncate font-serif">{name}</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="reviews">
          <TabsList className="w-full">
            <TabsTrigger value="reviews">Reseñas</TabsTrigger>
            <TabsTrigger value="affiliates">Afiliados</TabsTrigger>
          </TabsList>
          <TabsContent value="reviews" className="pt-2">
            <ReviewsManager businessId={businessId} />
          </TabsContent>
          <TabsContent value="affiliates" className="pt-2">
            <VisitsCounter visits={visits} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
