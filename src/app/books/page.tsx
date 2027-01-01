import { PageEnter } from "@/components/ui/motion";
import { BooksPage } from "@/components/books/books-page";
export default function BooksRoutePage(){ return (
    <PageEnter>
      <BooksPage />
    </PageEnter>
  ); }
