import { Command } from "../Command";
import { IDocument } from "../document/IDocument";

export class ClearCommand implements Command {
  private document: IDocument;
  private previousContents: string = "";

  constructor(document: IDocument) {
    this.document = document;
  }

  public execute(): void {
    this.previousContents = this.document.getContents();
    this.document.clear();
  }

  public undo(): void {
    this.document.insert(0, this.previousContents);
  }
}
