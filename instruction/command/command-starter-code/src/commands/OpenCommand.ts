import { Command } from "../Command";
import { IDocument } from "../document/IDocument";

export class OpenCommand implements Command {
  private document: IDocument;
  private fileName: string;
  private previousContents: string = "";

  constructor(document: IDocument, fileName: string) {
    this.document = document;
    this.fileName = fileName;
  }

  public execute(): void {
    this.previousContents = this.document.getContents();
    this.document.open(this.fileName);
  }

  public undo(): void {
    this.document.clear();
    this.document.insert(0, this.previousContents);
  }
}
