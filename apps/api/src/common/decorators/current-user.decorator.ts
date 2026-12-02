import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserSession } from '@crm/shared';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UserSession => {
    const request = ctx.switchToHttp().getRequest<{ user: UserSession }>();
    return request.user;
  },
);
