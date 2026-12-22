import { Fragment } from "react";
import { Link } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb.tsx";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import type { Crumb } from "@/lib/structured-data.ts";

// Visible navigation trail; the matching BreadcrumbList JSON-LD is built by the page
// from the same crumbs so both always agree.
export default function PageBreadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const lp = useLocalePath();
  return (
    <Breadcrumb className="pb-4">
      <BreadcrumbList>
        {crumbs.map((c, i) => (
          <Fragment key={c.path}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem className="min-w-0">
              {i === crumbs.length - 1 ? (
                <BreadcrumbPage className="truncate">{c.name}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild className="cursor-pointer">
                  <Link to={lp(c.path)}>{c.name}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
