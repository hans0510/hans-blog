import { NextResponse } from "next/server.js";

import { AdminPostValidationError } from "@/lib/admin/post-input";
import { UnauthorizedAdminError } from "@/lib/auth/admin";
import { rejectCrossOriginAdminRequest } from "@/lib/auth/csrf";
import {
  adminPostOperations,
  runGuardedPostMutation,
  type AdminPostOperation,
} from "@/lib/admin/post-mutations";

export const runtime = "nodejs";

type AdminPostMutationRouteContext = {
  params: Promise<{
    operation: string;
  }>;
};

function isAdminPostOperation(
  operation: string,
): operation is AdminPostOperation {
  return (adminPostOperations as readonly string[]).includes(operation);
}

function unauthorizedResponse(error: UnauthorizedAdminError) {
  return new NextResponse(error.message, { status: 401 });
}

function notFoundResponse() {
  return new NextResponse(null, { status: 404 });
}

function validationResponse(error: AdminPostValidationError) {
  return NextResponse.json(
    {
      error: error.message,
      fieldErrors: error.fieldErrors,
    },
    { status: 400 },
  );
}

export async function POST(
  request: Request,
  { params }: AdminPostMutationRouteContext,
) {
  const csrfFailure = rejectCrossOriginAdminRequest(request);

  if (csrfFailure) {
    return csrfFailure;
  }

  const { operation } = await params;

  if (!isAdminPostOperation(operation)) {
    return notFoundResponse();
  }

  try {
    return NextResponse.json(
      await runGuardedPostMutation(operation, () => request.json()),
    );
  } catch (error) {
    if (error instanceof UnauthorizedAdminError) {
      return unauthorizedResponse(error);
    }

    if (error instanceof AdminPostValidationError) {
      return validationResponse(error);
    }

    throw error;
  }
}
