export default function handler(_req: any, res: any) {
  return res.status(410).json({
    error: 'The one-time demo account provisioning endpoint is closed.',
  });
}
