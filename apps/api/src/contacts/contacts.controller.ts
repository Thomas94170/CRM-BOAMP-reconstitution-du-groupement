import { Body, Controller, Delete, Get, Header, Inject, Param, Post } from '@nestjs/common';
import { ContactDetail } from '@crm/shared';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Controller()
export class ContactsController {
  constructor(@Inject(ContactsService) private readonly contactsService: ContactsService) {}

  @Get('operations/:operationId/contacts')
  listByOperation(@Param('operationId') operationId: string): Promise<ContactDetail[]> {
    return this.contactsService.listByOperation(operationId);
  }

  @Post('contacts')
  upsertContact(@Body() dto: CreateContactDto): Promise<ContactDetail> {
    return this.contactsService.upsertContact(dto);
  }

  @Delete('contacts/:id')
  deleteContact(@Param('id') id: string): Promise<{ deleted: true; id: string }> {
    return this.contactsService.deleteContact(id);
  }

  @Get('operations/:operationId/contacts/export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="contacts-chantier.csv"')
  exportCsv(@Param('operationId') operationId: string): Promise<string> {
    return this.contactsService.exportOperationCsv(operationId);
  }
}
